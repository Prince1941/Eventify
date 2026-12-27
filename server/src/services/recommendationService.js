import crypto from 'node:crypto';
import { getEnv } from '../config/env.js';
import { ApiError } from '../middleware/errorMiddleware.js';
import { Attendance } from '../models/Attendance.js';
import { Event } from '../models/Event.js';
import { RecommendationLog } from '../models/RecommendationLog.js';
import { RecommendationMetric } from '../models/RecommendationMetric.js';
import { Registration } from '../models/Registration.js';
import { User } from '../models/User.js';
import { WishlistItem } from '../models/WishlistItem.js';
import { findEventByIdOrLegacy } from './eventService.js';

let customLlmClient = null;

export function setLlmClientForTesting(fn) {
  customLlmClient = fn;
}

export function resetLlmClientForTesting() {
  customLlmClient = null;
}

const DEPARTMENT_CATEGORY_HINTS = [
  {
    deptKeyword: 'computer science',
    categories: ['Technical', 'Workshop'],
    keywords: ['coding', 'hackathon', 'ai', 'web', 'cloud', 'software', 'app'],
  },
  {
    deptKeyword: 'information science',
    categories: ['Technical', 'Workshop'],
    keywords: ['data', 'software', 'cloud', 'web', 'system', 'security'],
  },
  {
    deptKeyword: 'artificial intelligence',
    categories: ['Technical', 'Workshop', 'Seminar'],
    keywords: ['ai', 'machine learning', 'ml', 'neural', 'data', 'python'],
  },
  {
    deptKeyword: 'electronics',
    categories: ['Technical', 'Workshop'],
    keywords: ['iot', 'hardware', 'embedded', 'robotics', 'circuit', 'chip'],
  },
  {
    deptKeyword: 'electrical',
    categories: ['Technical', 'Workshop'],
    keywords: ['robotics', 'energy', 'power', 'ev', 'automation'],
  },
  {
    deptKeyword: 'mechanical',
    categories: ['Technical', 'Workshop', 'Sports'],
    keywords: ['robotics', 'cad', 'design', 'drone', 'manufactur'],
  },
  {
    deptKeyword: 'civil',
    categories: ['Seminar', 'Workshop'],
    keywords: ['sustainab', 'design', 'urban', 'structur', 'campus'],
  },
];

function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function isEventEligibleForRecommendation(event, registeredEventIds, todayIso) {
  if (!event) return false;
  if (['Cancelled', 'Completed', 'Past', 'Closed'].includes(event.status)) {
    return false;
  }
  if (registeredEventIds.has(event._id.toString())) {
    return false;
  }
  if (event.date && event.date < todayIso) {
    return false;
  }
  if (event.registrationDeadline && event.registrationDeadline < todayIso) {
    return false;
  }
  const availableSeats = Math.max(
    0,
    Number(event.capacity || 0) - Number(event.registeredCount || 0)
  );
  const minRequired =
    event.registrationType === 'team'
      ? Math.max(2, Number(event.minTeamSize) || 2)
      : 1;
  if (availableSeats < minRequired) {
    return false;
  }
  return true;
}

function tokenizeKeywords(str) {
  return String(str || '')
    .toLowerCase()
    .split(/[^a-z0-9+.#]+/)
    .filter((w) => w.length >= 2);
}

function matchesPhrase(haystack, phrase) {
  const cleanPhrase = String(phrase || '').trim().toLowerCase();
  if (!cleanPhrase) return false;
  if (haystack.includes(cleanPhrase)) return true;
  const words = tokenizeKeywords(cleanPhrase).filter(
    (w) => !['and', 'the', 'for', 'with'].includes(w)
  );
  return words.some((w) => haystack.includes(w));
}

function scoreEventRuleBased(event, signals) {
  const haystack = [
    event.title,
    event.category,
    event.description,
    event.organizer,
    event.venue,
  ]
    .join(' ')
    .toLowerCase();

  let score = 10;
  const matchedSignals = [];
  const reasons = [];

  // 1. Explicit interests
  const matchedInterests = signals.interests.filter((interest) =>
    matchesPhrase(haystack, interest)
  );
  if (matchedInterests.length > 0) {
    score += 35 + (matchedInterests.length - 1) * 10;
    matchedSignals.push('interests');
    reasons.push(
      `Recommended because you selected ${matchedInterests[0]} as an interest`
    );
  }

  // 2. Skills match
  const matchedSkills = signals.skills.filter((skill) =>
    matchesPhrase(haystack, skill)
  );
  if (matchedSkills.length > 0) {
    score += 22 + (matchedSkills.length - 1) * 8;
    matchedSignals.push('skills');
    if (reasons.length === 0) {
      reasons.push(`Aligns with your skills in ${matchedSkills[0]}`);
    }
  }

  // 3. Previously attended / registered events similarity
  const attendedMatch = signals.attendedCategories.has(event.category);
  const pastRegMatch = signals.pastCategories.has(event.category);
  if (attendedMatch) {
    score += 24;
    matchedSignals.push('attended_history');
    if (reasons.length === 0) {
      reasons.push(`Similar to ${event.category} events you previously attended`);
    }
  } else if (pastRegMatch) {
    score += 18;
    matchedSignals.push('registration_history');
    if (reasons.length === 0) {
      reasons.push(`Matches ${event.category} events you have registered for before`);
    }
  }

  // 4. Explored categories & wishlist signals
  const exploreCount = signals.exploredCategoriesMap[event.category] || 0;
  const wishlistCatMatch = signals.savedCategories.has(event.category);
  const isSavedEvent = signals.savedEventIds.has(event._id.toString());

  if (isSavedEvent) {
    score += 25;
    matchedSignals.push('wishlist');
    if (reasons.length === 0) {
      reasons.push('Saved in your event wishlist with available seats');
    }
  } else if (wishlistCatMatch || exploreCount >= 2) {
    score += 16;
    matchedSignals.push('explored_categories');
    if (reasons.length === 0) {
      reasons.push(
        `Matches the ${event.category} category you frequently explore`
      );
    }
  }

  // 5. Department & Academic Year relevance
  const deptLower = signals.department.toLowerCase();
  const deptHint = DEPARTMENT_CATEGORY_HINTS.find((h) =>
    deptLower.includes(h.deptKeyword)
  );
  const deptMatch =
    (deptHint &&
      (deptHint.categories.includes(event.category) ||
        deptHint.keywords.some((kw) => haystack.includes(kw)))) ||
    (deptLower && matchesPhrase(haystack, signals.department));

  if (deptMatch) {
    score += 15;
    matchedSignals.push('department_year');
    if (reasons.length === 0) {
      reasons.push(
        signals.year
          ? `Matches your ${signals.department} (${signals.year}) profile`
          : `Relevant to your ${signals.department} department`
      );
    }
  }

  // 6. Fallback generic helpful explanation if still neutral upcoming event
  if (reasons.length === 0) {
    reasons.push(`Popular upcoming ${event.category} event with open seats`);
  }

  return {
    event,
    score: Math.min(100, score),
    reason: `${reasons[0]}.`,
    matchedSignals,
  };
}

async function callConfiguredLlm({ signals, candidates }) {
  const env = getEnv();
  if (!customLlmClient && (!env.llmEnabled || !env.llmApiKey)) {
    return null;
  }

  const compactCandidates = candidates.map((evt) => ({
    id: evt._id.toString(),
    title: evt.title,
    category: evt.category,
    date: evt.date,
    description: String(evt.description || '').slice(0, 180),
  }));

  const structuredInput = {
    studentProfile: {
      department: signals.department || 'Unspecified',
      academicYear: signals.year || 'Unspecified',
      interests: signals.interests,
      skills: signals.skills,
      exploredCategories: signals.exploredCategoriesMap,
      previouslyAttendedTitles: signals.attendedTitles,
      previouslyRegisteredCategories: Array.from(signals.pastCategories),
      savedCategories: Array.from(signals.savedCategories),
    },
    eligibleEvents: compactCandidates,
    instructions:
      'Rank up to 6 eligibleEvents for this student. ONLY use exact "id" values from eligibleEvents. Respond ONLY with valid JSON: {"recommendations":[{"eventId":"...","score":0-100,"reason":"One short clear sentence explaining why based on profile"}]}.',
  };

  if (customLlmClient) {
    return customLlmClient(structuredInput);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(env.llmApiUrl, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.llmApiKey}`,
      },
      body: JSON.stringify({
        model: env.llmModel,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You recommend college events using ONLY the exact candidate event IDs provided. Never invent events or event details. Output strict JSON.',
          },
          {
            role: 'user',
            content: JSON.stringify(structuredInput),
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`LLM HTTP ${response.status}`);
    }
    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content;
    if (!content) return null;

    const cleaned = String(content)
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    return JSON.parse(cleaned);
  } finally {
    clearTimeout(timeout);
  }
}

function formatRecommendationItem(event, score, reason, matchedSignals, savedSet) {
  const availableSeats = Math.max(
    0,
    Number(event.capacity || 0) - Number(event.registeredCount || 0)
  );
  return {
    eventId: event.id || event._id.toString(),
    score,
    reason,
    matchedSignals: matchedSignals || [],
    isSaved: savedSet.has(event._id.toString()),
    event: {
      id: event.id || event._id.toString(),
      legacyId: event.legacyId || null,
      title: event.title,
      description: event.description,
      category: event.category,
      date: event.date,
      time: event.time,
      venue: event.venue,
      organizer: event.organizer,
      capacity: event.capacity,
      registeredCount: event.registeredCount,
      availableSeats,
      registrationDeadline: event.registrationDeadline || event.date,
      registrationType: event.registrationType,
      minTeamSize: event.minTeamSize,
      maxTeamSize: event.maxTeamSize,
      requireTeamName: event.requireTeamName,
      requiredFields: event.requiredFields,
      registrationInstructions: event.registrationInstructions,
      status: event.status,
      image: event.image || '',
    },
  };
}

export async function getStudentRecommendations(
  studentUser,
  { forceRefresh = false, limit = 6 } = {}
) {
  const maxItems = Math.min(12, Math.max(1, Number(limit) || 6));
  const env = getEnv();
  const email = studentUser.email.toLowerCase();

  const [freshUser, allEvents, studentRegs, studentAttendance] = await Promise.all([
    User.findById(studentUser._id).populate('savedEventIds'),
    Event.find().sort({ date: 1 }),
    Registration.find({
      $or: [
        { submittedBy: studentUser._id },
        { submittedByEmail: email },
        { 'participant.email': email },
        { 'teamLeader.email': email },
        { 'members.email': email },
      ],
    }).populate('eventId'),
    Attendance.find({
      participantEmail: email,
      status: { $in: ['present', 'checked-in'] },
    }).populate('eventId'),
  ]);

  if (!freshUser) {
    throw new ApiError(404, 'Student account not found.');
  }

  const registeredEventIds = new Set();
  const pastCategories = new Set();
  for (const reg of studentRegs) {
    const evt = reg.eventId;
    const evtIdStr = evt?._id ? evt._id.toString() : reg.eventId?.toString();
    if (evtIdStr && ['pending', 'approved'].includes(reg.status)) {
      registeredEventIds.add(evtIdStr);
    }
    if (evt?.category && reg.status !== 'cancelled' && reg.status !== 'rejected') {
      pastCategories.add(evt.category);
    }
  }

  const attendedCategories = new Set();
  const attendedTitles = [];
  for (const att of studentAttendance) {
    const evt = att.eventId;
    if (evt?.category) attendedCategories.add(evt.category);
    if (evt?.title) attendedTitles.push(evt.title);
    if (evt?._id) registeredEventIds.add(evt._id.toString());
  }

  const savedEventIds = new Set();
  const savedCategories = new Set();
  for (const savedEvt of freshUser.savedEventIds || []) {
    if (savedEvt?._id) {
      savedEventIds.add(savedEvt._id.toString());
      if (savedEvt.category) savedCategories.add(savedEvt.category);
    } else if (savedEvt) {
      savedEventIds.add(savedEvt.toString());
    }
  }

  const exploredCategoriesMap =
    freshUser.exploredCategories instanceof Map
      ? Object.fromEntries(freshUser.exploredCategories.entries())
      : { ...(freshUser.exploredCategories || {}) };

  const signals = {
    interests: Array.isArray(freshUser.interests) ? freshUser.interests : [],
    skills: Array.isArray(freshUser.skills) ? freshUser.skills : [],
    department: freshUser.department || '',
    year: freshUser.year || '',
    savedEventIds,
    savedCategories,
    exploredCategoriesMap,
    pastCategories,
    attendedCategories,
    attendedTitles: attendedTitles.slice(0, 8),
  };

  const todayIso = getTodayIsoDate();
  const eligibleEvents = allEvents.filter((evt) =>
    isEventEligibleForRecommendation(evt, registeredEventIds, todayIso)
  );

  const candidateMap = new Map(
    eligibleEvents.map((evt) => [evt._id.toString(), evt])
  );

  // Build deterministic cache signature including profile & available event capacity
  const sigInput = JSON.stringify({
    interests: signals.interests,
    skills: signals.skills,
    department: signals.department,
    year: signals.year,
    saved: Array.from(savedEventIds).sort(),
    explored: exploredCategoriesMap,
    registered: Array.from(registeredEventIds).sort(),
    candidates: eligibleEvents.map((e) => `${e._id.toString()}:${e.registeredCount}:${e.status}`),
  });
  const profileSignature = crypto
    .createHash('sha256')
    .update(sigInput)
    .digest('hex');

  if (!forceRefresh) {
    const cached = await RecommendationLog.findOne({
      userId: freshUser._id,
      profileSignature,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (cached && cached.items.length > 0) {
      const validCached = cached.items
        .filter((item) => candidateMap.has(item.eventId.toString()))
        .slice(0, maxItems)
        .map((item) =>
          formatRecommendationItem(
            candidateMap.get(item.eventId.toString()),
            item.score,
            item.reason,
            item.matchedSignals,
            savedEventIds
          )
        );

      if (validCached.length > 0) {
        return {
          engine: cached.engine,
          cached: true,
          profileSignals: {
            interests: signals.interests,
            skills: signals.skills,
            department: signals.department,
            year: signals.year,
            savedCount: savedEventIds.size,
          },
          recommendations: validCached,
        };
      }
    }
  }

  let engineUsed = 'rule_based';
  let ranked = [];

  if (eligibleEvents.length > 0) {
    // 1) Try configurable backend LLM if enabled/mocked
    try {
      const llmRaw = await callConfiguredLlm({
        signals,
        candidates: eligibleEvents,
      });

      if (llmRaw && Array.isArray(llmRaw.recommendations)) {
        const seenIds = new Set();
        for (const rec of llmRaw.recommendations) {
          const idStr = String(rec?.eventId || '').trim();
          const matchedEvent = candidateMap.get(idStr);
          // Strict guard: never allow hallucinated/ineligible/duplicate event IDs
          if (!matchedEvent || seenIds.has(idStr)) continue;
          seenIds.add(idStr);

          const cleanReason =
            String(rec?.reason || '').trim() ||
            `Matches your ${freshUser.department || 'campus'} interests.`;
          const numericScore = Number.isFinite(Number(rec?.score))
            ? Math.min(100, Math.max(1, Number(rec.score)))
            : 85;

          ranked.push({
            event: matchedEvent,
            score: numericScore,
            reason: cleanReason,
            matchedSignals: ['ai_matched'],
          });
        }

        if (ranked.length > 0) {
          engineUsed = 'llm';
        }
      }
    } catch {
      // Gracefully fall back to rule-based recommendations
      ranked = [];
      engineUsed = 'rule_based';
    }

    // 2) Rule-based scoring (full fallback or top-up to limit)
    const ruleScored = eligibleEvents
      .map((evt) => scoreEventRuleBased(evt, signals))
      .sort((a, b) => b.score - a.score);

    const existingIds = new Set(ranked.map((r) => r.event._id.toString()));
    for (const item of ruleScored) {
      if (ranked.length >= maxItems) break;
      if (!existingIds.has(item.event._id.toString())) {
        ranked.push(item);
        existingIds.add(item.event._id.toString());
      }
    }
  }

  const finalItems = ranked.slice(0, maxItems);

  // Cache results in MongoDB
  if (finalItems.length > 0) {
    await RecommendationLog.create({
      userId: freshUser._id,
      profileSignature,
      engine: engineUsed,
      items: finalItems.map((item) => ({
        eventId: item.event._id,
        score: item.score,
        reason: item.reason,
        matchedSignals: item.matchedSignals,
      })),
      expiresAt: new Date(Date.now() + env.recommendationCacheTtlMs),
    });

    // Increment anonymous aggregate impressions per category
    const categoryImpressions = new Map();
    for (const item of finalItems) {
      const cat = item.event.category || 'Technical';
      categoryImpressions.set(cat, (categoryImpressions.get(cat) || 0) + 1);
    }
    for (const [category, count] of categoryImpressions.entries()) {
      await RecommendationMetric.findOneAndUpdate(
        { category },
        { $inc: { impressions: count } },
        { upsert: true }
      );
    }
  }

  return {
    engine: engineUsed,
    cached: false,
    profileSignals: {
      interests: signals.interests,
      skills: signals.skills,
      department: signals.department,
      year: signals.year,
      savedCount: savedEventIds.size,
    },
    recommendations: finalItems.map((item) =>
      formatRecommendationItem(
        item.event,
        item.score,
        item.reason,
        item.matchedSignals,
        savedEventIds
      )
    ),
  };
}

export async function toggleSavedEvent(studentUser, eventIdParam) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  const user = await User.findById(studentUser._id);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  const targetId = event._id.toString();
  const existingIdx = (user.savedEventIds || []).findIndex(
    (id) => id.toString() === targetId
  );

  let saved;
  if (existingIdx >= 0) {
    user.savedEventIds.splice(existingIdx, 1);
    saved = false;
    await WishlistItem.findOneAndDelete({
      userId: studentUser._id,
      eventId: event._id,
    });
  } else {
    user.savedEventIds.push(event._id);
    saved = true;
    await WishlistItem.updateOne(
      { userId: studentUser._id, eventId: event._id },
      { $setOnInsert: { userId: studentUser._id, eventId: event._id } },
      { upsert: true }
    );
    await RecommendationMetric.findOneAndUpdate(
      { category: event.category || 'Technical' },
      { $inc: { wishlistSaves: 1 } },
      { upsert: true }
    );
  }

  await user.save();
  return {
    saved,
    eventId: event.id || targetId,
    savedEventIds: user.savedEventIds.map((id) => id.toString()),
  };
}

export async function recordCategoryExploration(studentUser, category) {
  const cleanCat = String(category || '').trim();
  if (!cleanCat || cleanCat === 'All') {
    return { tracked: false };
  }

  await User.findByIdAndUpdate(studentUser._id, {
    $inc: { [`exploredCategories.${cleanCat}`]: 1 },
  });

  return { tracked: true, category: cleanCat };
}

export async function recordRecommendationClick(studentUser, eventIdParam) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  await RecommendationMetric.findOneAndUpdate(
    { category: event.category || 'Technical' },
    { $inc: { clicks: 1 } },
    { upsert: true }
  );

  await recordCategoryExploration(studentUser, event.category);

  return { tracked: true, category: event.category };
}

/**
 * Privacy-preserving Admin Analytics summarizing popular event categories and
 * recommendation engagement (no personal student data exposed).
 */
export async function getRecommendationAnalyticsAdmin() {
  const [events, activeRegs, metrics] = await Promise.all([
    Event.find().select('category registeredCount status'),
    Registration.find({ status: { $in: ['pending', 'approved'] } }).populate(
      'eventId',
      'category'
    ),
    RecommendationMetric.find().sort({ impressions: -1 }),
  ]);

  const categoryMap = new Map();
  const ensureCat = (cat) => {
    if (!categoryMap.has(cat)) {
      categoryMap.set(cat, {
        category: cat,
        eventCount: 0,
        activeRegistrations: 0,
        impressions: 0,
        clicks: 0,
        wishlistSaves: 0,
        engagementRate: 0,
      });
    }
    return categoryMap.get(cat);
  };

  for (const evt of events) {
    const entry = ensureCat(evt.category || 'Other');
    entry.eventCount += 1;
  }

  for (const reg of activeRegs) {
    const cat = reg.eventId?.category;
    if (cat) {
      ensureCat(cat).activeRegistrations += 1;
    }
  }

  let totalImpressions = 0;
  let totalClicks = 0;
  let totalWishlistSaves = 0;

  for (const m of metrics) {
    const entry = ensureCat(m.category);
    entry.impressions = m.impressions || 0;
    entry.clicks = m.clicks || 0;
    entry.wishlistSaves = m.wishlistSaves || 0;
    entry.engagementRate =
      entry.impressions > 0
        ? Math.round((entry.clicks / entry.impressions) * 1000) / 10
        : 0;

    totalImpressions += entry.impressions;
    totalClicks += entry.clicks;
    totalWishlistSaves += entry.wishlistSaves;
  }

  const categories = Array.from(categoryMap.values()).sort(
    (a, b) =>
      b.activeRegistrations + b.clicks - (a.activeRegistrations + a.clicks)
  );

  return {
    summary: {
      totalImpressions,
      totalClicks,
      totalWishlistSaves,
      overallCtr:
        totalImpressions > 0
          ? Math.round((totalClicks / totalImpressions) * 1000) / 10
          : 0,
      topCategory: categories[0]?.category || 'Technical',
    },
    categories,
  };
}
