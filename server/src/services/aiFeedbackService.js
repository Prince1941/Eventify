import { Feedback } from '../models/Feedback.js';
import { findEventByIdOrLegacy } from './eventService.js';
import {
  consumeAiQuota,
  invokeStructuredAi,
} from './aiProviderService.js';

const THEME_RULES = [
  {
    key: 'Organization & Coordination',
    polarity: 'both',
    keywords: ['organiz', 'schedule', 'timing', 'delay', 'late', 'coord', 'manage', 'smooth', 'well run'],
  },
  {
    key: 'Speakers & Content Quality',
    polarity: 'both',
    keywords: ['speaker', 'mentor', 'session', 'workshop', 'content', 'hands-on', 'topic', 'helpful', 'informative'],
  },
  {
    key: 'Venue, Audio & Facilities',
    polarity: 'both',
    keywords: ['venue', 'hall', 'ac', 'audio', 'mic', 'sound', 'seating', 'wifi', 'projector', 'crowd'],
  },
  {
    key: 'Food & Logistics',
    polarity: 'both',
    keywords: ['food', 'snack', 'lunch', 'water', 'refreshment', 'registration desk', 'queue', 'check-in'],
  },
  {
    key: 'Hands-on Time & Pacing',
    polarity: 'both',
    keywords: ['time', 'duration', 'short', 'long', 'fast', 'rush', 'pace', 'practice'],
  },
];

function extractDeterministicInsights(reviews) {
  const positiveThemes = new Map();
  const negativeThemes = new Map();
  const complaints = [];
  const suggestions = [];

  for (const r of reviews) {
    const comment = String(r.comment || '').trim();
    const suggestion = String(r.suggestions || '').trim();
    const textLower = `${comment} ${suggestion}`.toLowerCase();

    if (suggestion && suggestion.length >= 4) {
      suggestions.push({
        text: suggestion,
        rating: r.rating,
        eventTitle: r.eventId?.title || 'Event',
      });
    }

    if (r.rating <= 2 && comment) {
      complaints.push({
        text: comment,
        rating: r.rating,
        eventTitle: r.eventId?.title || 'Event',
      });
    }

    for (const rule of THEME_RULES) {
      const matched = rule.keywords.some((kw) => textLower.includes(kw));
      if (!matched) continue;
      if (r.rating >= 4) {
        positiveThemes.set(rule.key, (positiveThemes.get(rule.key) || 0) + 1);
      } else if (r.rating <= 3) {
        negativeThemes.set(rule.key, (negativeThemes.get(rule.key) || 0) + 1);
      }
    }
  }

  // Fallback general buckets if reviews have ratings without detailed theme keywords
  if (positiveThemes.size === 0 && reviews.some((r) => r.rating >= 4)) {
    const count = reviews.filter((r) => r.rating >= 4).length;
    positiveThemes.set('Overall Event Experience', count);
  }
  if (negativeThemes.size === 0 && reviews.some((r) => r.rating <= 2)) {
    const count = reviews.filter((r) => r.rating <= 2).length;
    negativeThemes.set('Low-Rating Sessions / Logistics', count);
  }

  const toRanked = (map) =>
    Array.from(map.entries())
      .map(([theme, mentions]) => ({ theme, mentions }))
      .sort((a, b) => b.mentions - a.mentions)
      .slice(0, 6);

  return {
    positiveThemes: toRanked(positiveThemes),
    negativeThemes: toRanked(negativeThemes),
    commonComplaints: complaints.slice(0, 8).map((c) => c.text),
    suggestions: suggestions.slice(0, 8).map((s) => s.text),
  };
}

function sanitizeThemeArray(arr) {
  if (!Array.isArray(arr)) return null;
  const cleaned = [];
  for (const item of arr.slice(0, 6)) {
    if (typeof item === 'string' && item.trim()) {
      cleaned.push({ theme: item.trim(), mentions: null });
    } else if (item && typeof item === 'object' && String(item.theme || '').trim()) {
      const mentionsNum = Number(item.mentions);
      cleaned.push({
        theme: String(item.theme).trim(),
        mentions: Number.isFinite(mentionsNum) && mentionsNum > 0 ? Math.round(mentionsNum) : null,
      });
    }
  }
  return cleaned.length > 0 ? cleaned : null;
}

export async function analyzeFeedbackInsights(filters = {}, adminUser) {
  await consumeAiQuota(adminUser._id, 'feedback_insights');

  const query = { status: 'visible' };
  if (filters.eventId && filters.eventId !== 'All') {
    const evt = await findEventByIdOrLegacy(filters.eventId);
    if (evt) query.eventId = evt._id;
  }
  if (filters.department && filters.department !== 'All') {
    query.department = filters.department;
  }
  if (filters.startDate || filters.endDate) {
    query.createdAt = {};
    if (filters.startDate) {
      query.createdAt.$gte = new Date(`${filters.startDate}T00:00:00.000Z`);
    }
    if (filters.endDate) {
      query.createdAt.$lte = new Date(`${filters.endDate}T23:59:59.999Z`);
    }
  }

  const allVisible = await Feedback.find(query)
    .populate('eventId', 'title category date venue')
    .sort({ createdAt: -1 });

  const filteredByCategory =
    filters.category && filters.category !== 'All'
      ? allVisible.filter((f) => f.eventId?.category === filters.category)
      : allVisible;

  const analyzedCount = filteredByCategory.length;
  const sampleSizeStatus =
    analyzedCount === 0 ? 'empty' : analyzedCount < 3 ? 'small' : 'adequate';
  const sampleWarning =
    analyzedCount === 0
      ? 'No verified attendee feedback records match the current filters.'
      : analyzedCount < 3
        ? `Small sample size (${analyzedCount} response${analyzedCount === 1 ? '' : 's'}): treat sentiment trends as preliminary until at least 3 responses are collected.`
        : '';

  const distributionCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const eventMap = new Map();
  const deptMap = new Map();

  let ratingSum = 0;
  let positiveCount = 0;
  let neutralCount = 0;
  let negativeCount = 0;

  for (const row of filteredByCategory) {
    const r = Number(row.rating) || 0;
    ratingSum += r;
    if (distributionCounts[r] !== undefined) distributionCounts[r] += 1;
    if (r >= 4) positiveCount += 1;
    else if (r === 3) neutralCount += 1;
    else negativeCount += 1;

    if (row.eventId) {
      const eId = row.eventId._id.toString();
      if (!eventMap.has(eId)) {
        eventMap.set(eId, {
          eventId: eId,
          title: row.eventId.title,
          category: row.eventId.category,
          date: row.eventId.date,
          count: 0,
          sum: 0,
          positiveCount: 0,
          negativeCount: 0,
        });
      }
      const evEntry = eventMap.get(eId);
      evEntry.count += 1;
      evEntry.sum += r;
      if (r >= 4) evEntry.positiveCount += 1;
      if (r <= 2) evEntry.negativeCount += 1;
    }

    const dept = String(row.department || 'Unspecified').trim() || 'Unspecified';
    if (!deptMap.has(dept)) {
      deptMap.set(dept, { department: dept, count: 0, sum: 0 });
    }
    const dEntry = deptMap.get(dept);
    dEntry.count += 1;
    dEntry.sum += r;
  }

  const averageRating =
    analyzedCount > 0 ? Math.round((ratingSum / analyzedCount) * 100) / 100 : 0;

  const overallSatisfaction =
    analyzedCount === 0
      ? 'insufficient_data'
      : averageRating >= 4.0
        ? 'positive'
        : averageRating >= 3.0
          ? 'mixed'
          : 'needs_improvement';

  const ratingDistribution = [5, 4, 3, 2, 1].map((stars) => ({
    rating: `${stars}★`,
    stars,
    count: distributionCounts[stars],
    percentage:
      analyzedCount > 0
        ? Math.round((distributionCounts[stars] / analyzedCount) * 1000) / 10
        : null,
  }));

  const sentimentSummary = {
    positiveCount,
    neutralCount,
    negativeCount,
    positivePercent:
      analyzedCount > 0
        ? Math.round((positiveCount / analyzedCount) * 1000) / 10
        : null,
    neutralPercent:
      analyzedCount > 0
        ? Math.round((neutralCount / analyzedCount) * 1000) / 10
        : null,
    negativePercent:
      analyzedCount > 0
        ? Math.round((negativeCount / analyzedCount) * 1000) / 10
        : null,
  };

  const eventComparisons = Array.from(eventMap.values())
    .map((e) => ({
      eventId: e.eventId,
      title: e.title,
      category: e.category,
      date: e.date,
      responsesCount: e.count,
      averageRating: Math.round((e.sum / e.count) * 100) / 100,
      positiveRatePercent: Math.round((e.positiveCount / e.count) * 1000) / 10,
    }))
    .sort((a, b) => b.averageRating - a.averageRating);

  const departmentTrends = Array.from(deptMap.values())
    .map((d) => ({
      department: d.department,
      responsesCount: d.count,
      averageRating: Math.round((d.sum / d.count) * 100) / 100,
    }))
    .sort((a, b) => b.responsesCount - a.responsesCount);

  const fallbackInsights = extractDeterministicInsights(filteredByCategory);
  let { positiveThemes, negativeThemes, commonComplaints, suggestions } =
    fallbackInsights;
  let executiveSummary =
    analyzedCount === 0
      ? 'Insufficient feedback records to generate an AI summary.'
      : `Analyzed ${analyzedCount} verified attendee response(s) averaging ${averageRating}/5 (${overallSatisfaction.replace('_', ' ')}).`;
  let engine = 'statistical-fallback';

  if (analyzedCount > 0) {
    // Strip all student PII (names, emails, USNs, userIds) before sending to LLM
    const redactEmails = (str) =>
      String(str || '').replace(
        /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
        '[redacted-email]'
      );
    const anonymizedSamples = filteredByCategory.slice(0, 60).map((r) => ({
      eventTitle: r.eventId?.title || 'Event',
      category: r.eventId?.category || '',
      department: r.department || 'Unspecified',
      rating: r.rating,
      comment: redactEmails(r.comment),
      suggestions: redactEmails(r.suggestions),
    }));

    try {
      const llmRaw = await invokeStructuredAi({
        moduleName: 'feedback_insights',
        systemPrompt:
          'Analyze anonymized college event feedback. Never invent percentages, ratings, or student names. Output valid JSON: {"executiveSummary":"...","positiveThemes":[{"theme":"...","mentions":1}],"negativeThemes":[{"theme":"...","mentions":1}],"commonComplaints":["..."],"suggestions":["..."]}.',
        userPayload: {
          analyzedCount,
          averageRating,
          responses: anonymizedSamples,
        },
      });

      if (llmRaw && typeof llmRaw === 'object') {
        let llmApplied = false;
        const parsedPos = sanitizeThemeArray(llmRaw.positiveThemes);
        const parsedNeg = sanitizeThemeArray(llmRaw.negativeThemes);
        if (parsedPos) {
          positiveThemes = parsedPos;
          llmApplied = true;
        }
        if (parsedNeg) {
          negativeThemes = parsedNeg;
          llmApplied = true;
        }
        if (Array.isArray(llmRaw.commonComplaints)) {
          const cleanC = llmRaw.commonComplaints
            .map((s) => String(s || '').trim())
            .filter((s) => s && !s.includes('@'))
            .slice(0, 8);
          if (cleanC.length > 0) {
            commonComplaints = cleanC;
            llmApplied = true;
          }
        }
        if (Array.isArray(llmRaw.suggestions)) {
          const cleanS = llmRaw.suggestions
            .map((s) => String(s || '').trim())
            .filter((s) => s && !s.includes('@'))
            .slice(0, 8);
          if (cleanS.length > 0) {
            suggestions = cleanS;
            llmApplied = true;
          }
        }
        const summaryCandidate = String(llmRaw.executiveSummary || '').trim();
        if (summaryCandidate && !summaryCandidate.includes('@')) {
          executiveSummary = summaryCandidate;
          llmApplied = true;
        }
        if (llmApplied) {
          engine = 'statistical+llm';
        }
      }
    } catch {
      // Deterministic statistical + keyword extraction remains authoritative
    }
  }

  return {
    engine,
    executiveSummary,
    analyzedCount,
    sampleSizeStatus,
    sampleWarning,
    overallSatisfaction,
    averageRating,
    ratingDistribution,
    sentimentSummary,
    positiveThemes,
    negativeThemes,
    commonComplaints,
    suggestions,
    eventComparisons,
    departmentTrends,
  };
}
