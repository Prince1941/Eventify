import { ApiError } from '../middleware/errorMiddleware.js';
import { Announcement } from '../models/Announcement.js';
import { Attendance } from '../models/Attendance.js';
import { Certificate } from '../models/Certificate.js';
import { Event } from '../models/Event.js';
import { EventPass } from '../models/EventPass.js';
import { Feedback } from '../models/Feedback.js';
import { Registration } from '../models/Registration.js';
import { VenueBooking } from '../models/VenueBooking.js';
import {
  consumeAiQuota,
  invokeStructuredAi,
} from './aiProviderService.js';

const SENSITIVE_ACTION_PATTERNS = [
  /\b(cancel|delete|remove|drop)\b.*\b(registration|event|booking|certificate)\b/i,
  /\b(approve|reject|revoke|reschedule|overwrite|submit|register me)\b/i,
];

function detectSensitiveAction(query) {
  return SENSITIVE_ACTION_PATTERNS.some((re) => re.test(query));
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);
}

function matchEventsByQuery(events, query) {
  const qLower = query.toLowerCase();
  const stopWords = new Set([
    'what', 'when', 'where', 'which', 'show', 'find', 'tell', 'about',
    'upcoming', 'events', 'event', 'campus', 'there', 'any', 'are', 'the',
    'for', 'with', 'how', 'can', 'my', 'me', 'is', 'in', 'on', 'to', 'of',
    'rules', 'team', 'registration', 'location', 'schedule', 'venue', 'near',
    'details', 'detail', 'info', 'information', 'check', 'does', 'exist', 'please',
  ]);
  const tokens = tokenize(qLower).filter((t) => !stopWords.has(t));

  if (tokens.length === 0) {
    return events.slice(0, 5);
  }

  return events
    .map((evt) => {
      const hay = `${evt.title} ${evt.category} ${evt.description} ${evt.venue} ${evt.organizer} ${evt.registrationType}`.toLowerCase();
      let hits = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) hits += 1;
      }
      if (qLower.includes('team') && ['team', 'both'].includes(evt.registrationType)) {
        hits += 2;
      }
      return { evt, hits };
    })
    .filter((item) => item.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .map((item) => item.evt)
    .slice(0, 5);
}

function buildStudentContextPayload({
  studentUser,
  events,
  myRegistrations,
  myPasses,
  myCertificates,
  announcements,
}) {
  const today = new Date().toISOString().slice(0, 10);
  const upcomingEvents = events.filter(
    (e) => !['Cancelled', 'Completed', 'Past'].includes(e.status) && e.date >= today
  );

  return {
    role: 'student',
    studentName: studentUser.name,
    today,
    upcomingEvents: upcomingEvents.slice(0, 20).map((e) => ({
      id: e._id.toString(),
      title: e.title,
      category: e.category,
      date: e.date,
      time: e.time,
      venue: e.venue,
      organizer: e.organizer,
      status: e.status,
      capacity: e.capacity,
      registeredCount: e.registeredCount,
      availableSeats: Math.max(0, (e.capacity || 0) - (e.registeredCount || 0)),
      registrationType: e.registrationType,
      minTeamSize: e.minTeamSize,
      maxTeamSize: e.maxTeamSize,
      requireTeamName: e.requireTeamName,
      registrationDeadline: e.registrationDeadline || e.date,
      requiredFields: e.requiredFields,
      url: `/events/${e._id.toString()}`,
    })),
    myRegistrations: myRegistrations.map((r) => ({
      registrationCode: r.registrationCode,
      eventTitle: r.eventId?.title || 'Event',
      eventId: r.eventId?._id?.toString() || '',
      eventDate: r.eventId?.date || '',
      eventVenue: r.eventId?.venue || '',
      registrationType: r.registrationType,
      teamName: r.teamName || '',
      participantCount: r.participantCount,
      status: r.status,
    })),
    myPasses: myPasses.map((p) => ({
      passCode: p.passCode,
      status: p.status,
      eventTitle: p.eventId?.title || 'Event',
      eventId: p.eventId?._id?.toString() || '',
    })),
    myCertificates: myCertificates.map((c) => ({
      certificateCode: c.certificateCode,
      title: c.title,
      certificateCategory: c.certificateCategory || 'participant',
      volunteerRole: c.volunteerRole || '',
      status: c.status,
      eventTitle: c.eventId?.title || 'Event',
    })),
    announcements: announcements.slice(0, 8).map((a) => ({
      title: a.title,
      message: String(a.message || '').slice(0, 200),
      priority: a.priority,
      eventTitle: a.eventId?.title || 'Campus-wide',
      publishedAt: a.publishedAt,
    })),
  };
}

function buildAdminOrOrganizerContext({
  actorUser,
  events,
  registrations,
  attendanceCount,
  feedbackStats,
  bookings,
}) {
  const isOrganizer = actorUser.role === 'organizer';
  const approachingCapacity = events
    .filter((e) => {
      if (['Cancelled', 'Completed', 'Past'].includes(e.status)) return false;
      const cap = Math.max(1, e.capacity || 1);
      return (e.registeredCount || 0) / cap >= 0.75;
    })
    .map((e) => ({
      id: e._id.toString(),
      title: e.title,
      date: e.date,
      registeredCount: e.registeredCount,
      capacity: e.capacity,
      utilizationPct: Math.round(((e.registeredCount || 0) / Math.max(1, e.capacity)) * 100),
      url: `/events/${e._id.toString()}`,
    }));

  const pendingRegistrations = registrations.filter((r) => r.status === 'pending');
  const approvedRegistrations = registrations.filter((r) => r.status === 'approved');

  // Detect scheduling conflicts across confirmed bookings OR same-date same-venue events
  const conflicts = [];
  for (let i = 0; i < bookings.length; i += 1) {
    for (let j = i + 1; j < bookings.length; j += 1) {
      const a = bookings[i];
      const b = bookings[j];
      if (
        a.venueId?.toString() === b.venueId?.toString() &&
        a.date === b.date &&
        a.effectiveStartMinutes < b.effectiveEndMinutes &&
        a.effectiveEndMinutes > b.effectiveStartMinutes
      ) {
        conflicts.push({
          date: a.date,
          venue: a.venueId?.name || 'Venue',
          first: `${a.eventTitle} (${a.startTime}-${a.endTime})`,
          second: `${b.eventTitle} (${b.startTime}-${b.endTime})`,
        });
      }
    }
  }

  // Also check events scheduled on identical date+venue+time without bookings
  const seenEventSlots = new Map();
  for (const ev of events) {
    if (['Cancelled', 'Completed', 'Past'].includes(ev.status)) continue;
    const key = `${ev.date}::${String(ev.venue || '').trim().toLowerCase()}::${String(ev.time || '').trim().toLowerCase()}`;
    if (seenEventSlots.has(key)) {
      conflicts.push({
        date: ev.date,
        venue: ev.venue,
        first: seenEventSlots.get(key).title,
        second: `${ev.title} (${ev.time})`,
      });
    } else {
      seenEventSlots.set(key, ev);
    }
  }

  return {
    role: actorUser.role,
    scopedToManagedEvents: isOrganizer,
    eventCount: events.length,
    events: events.slice(0, 20).map((e) => ({
      id: e._id.toString(),
      title: e.title,
      category: e.category,
      date: e.date,
      time: e.time,
      venue: e.venue,
      status: e.status,
      capacity: e.capacity,
      registeredCount: e.registeredCount,
      url: `/events/${e._id.toString()}`,
    })),
    registrationSummary: {
      totalRecords: registrations.length,
      pendingApprovals: pendingRegistrations.length,
      approvedCount: approvedRegistrations.length,
      rejectedCount: registrations.filter((r) => r.status === 'rejected').length,
      totalApprovedParticipants: approvedRegistrations.reduce(
        (s, r) => s + (r.participantCount || 1),
        0
      ),
    },
    approachingCapacity,
    attendanceTotalVerified: attendanceCount,
    feedbackSummary: feedbackStats,
    schedulingConflicts: conflicts,
  };
}

function buildFallbackAssistantReply({ query, context, events }) {
  const q = query.toLowerCase();
  const sensitive = detectSensitiveAction(query);
  const links = [];
  const unavailable = [];

  if (context.role === 'student') {
    const matched = matchEventsByQuery(events, query);

    if (sensitive) {
      return {
        answer:
          'Sensitive changes (like cancelling or modifying a registration) are never executed automatically from chat. Please confirm and complete the action directly inside My Registrations.',
        links: [{ label: 'Open My Registrations', to: '/student/registrations' }],
        requiresConfirmation: true,
        unavailableInfo: [],
      };
    }

    // Guard attempts to query another student's private records
    if (
      !q.includes('my ') &&
      (/\b(another|other|someone|student'?s|'s)\b/i.test(q) ||
        /\b(who else|other attendees|other registrations)\b/i.test(q)) &&
      /\b(registration|pass|certificate|attendance|email|usn|status)\b/i.test(q)
    ) {
      return {
        answer:
          'For student privacy, you can only inspect your own registrations, event passes, and certificates. Private records belonging to other students are restricted.',
        links: [{ label: 'View My Registrations', to: '/student/registrations' }],
        requiresConfirmation: false,
        unavailableInfo: ['Private records of other students are restricted'],
      };
    }

    // Student querying own registration status
    if (/\b(my|status|registered|registration status|enrolled)\b/i.test(q) && !/\brules?\b/i.test(q)) {
      if (context.myRegistrations.length === 0) {
        return {
          answer:
            'You do not have any event registrations recorded under your account yet. Browse upcoming events to register.',
          links: [{ label: 'Browse Events', to: '/events' }],
          requiresConfirmation: false,
          unavailableInfo: ['No registration records found for your account'],
        };
      }
      const lines = context.myRegistrations.map(
        (r) =>
          `• ${r.eventTitle} (${r.registrationCode}): ${r.status.toUpperCase()} — ${r.registrationType}${r.teamName ? ` [${r.teamName}]` : ''}, ${r.participantCount} participant(s)`
      );
      for (const r of context.myRegistrations.slice(0, 3)) {
        if (r.eventId) links.push({ label: r.eventTitle, to: `/events/${r.eventId}` });
      }
      links.push({ label: 'Manage My Registrations', to: '/student/registrations' });
      return {
        answer: `Here is the status of your ${context.myRegistrations.length} registration(s):\n${lines.join('\n')}`,
        links,
        requiresConfirmation: false,
        unavailableInfo: [],
      };
    }

    if (/\b(pass|qr|ticket)\b/i.test(q)) {
      if (context.myPasses.length === 0) {
        return {
          answer:
            'No digital QR event passes are currently available on your account. QR passes are automatically generated once an admin approves your registration.',
          links: [
            { label: 'My Event Passes', to: '/student/passes' },
            { label: 'My Registrations', to: '/student/registrations' },
          ],
          requiresConfirmation: false,
          unavailableInfo: ['No QR event passes issued yet'],
        };
      }
      const passLines = context.myPasses.map(
        (p) => `• ${p.eventTitle} (${p.passCode}): ${p.status.toUpperCase()}`
      );
      return {
        answer: `You have ${context.myPasses.length} event pass(es):\n${passLines.join('\n')}`,
        links: [{ label: 'Open My Event Passes', to: '/student/passes' }],
        requiresConfirmation: false,
        unavailableInfo: [],
      };
    }

    if (/\b(certificate|cert|pdf)\b/i.test(q)) {
      if (context.myCertificates.length === 0) {
        return {
          answer:
            'No certificates have been issued to your account yet. Certificates require an approved registration with verified event attendance (or verified volunteer completion).',
          links: [{ label: 'My Certificates', to: '/student/certificates' }],
          requiresConfirmation: false,
          unavailableInfo: ['No certificates issued yet'],
        };
      }
      const certLines = context.myCertificates.map(
        (c) =>
          `• ${c.title} (${c.certificateCode}) for ${c.eventTitle} — Status: ${c.status.toUpperCase()}`
      );
      return {
        answer: `Your verified certificates (${context.myCertificates.length}):\n${certLines.join('\n')}`,
        links: [{ label: 'View My Certificates', to: '/student/certificates' }],
        requiresConfirmation: false,
        unavailableInfo: [],
      };
    }

    if (/\b(announcement|notice|update)\b/i.test(q)) {
      if (context.announcements.length === 0) {
        return {
          answer: 'There are currently no published announcements visible to your profile.',
          links: [{ label: 'Announcements Board', to: '/announcements' }],
          requiresConfirmation: false,
          unavailableInfo: ['No active announcements'],
        };
      }
      const annLines = context.announcements
        .slice(0, 4)
        .map((a) => `• [${a.priority.toUpperCase()}] ${a.title} (${a.eventTitle})`);
      return {
        answer: `Latest published announcements:\n${annLines.join('\n')}`,
        links: [{ label: 'View All Announcements', to: '/announcements' }],
        requiresConfirmation: false,
        unavailableInfo: [],
      };
    }

    if (/\b(team|team size|leader|member|rule|rules|deadline|required)\b/i.test(q)) {
      const targetList = matched.length > 0 ? matched : context.upcomingEvents.slice(0, 3);
      if (targetList.length === 0) {
        return {
          answer: 'No upcoming events are available right now to check registration rules.',
          links: [{ label: 'Browse Events', to: '/events' }],
          requiresConfirmation: false,
          unavailableInfo: ['No upcoming events in database'],
        };
      }
      const ruleLines = targetList.map((e) => {
        const typeDesc =
          e.registrationType === 'team'
            ? `Team (${e.minTeamSize}-${e.maxTeamSize} members, leader included)`
            : e.registrationType === 'both'
              ? `Individual or Team (${e.minTeamSize}-${e.maxTeamSize} members)`
              : 'Individual only';
        return `• ${e.title}: ${typeDesc} | Deadline: ${e.registrationDeadline || e.date} | Seats left: ${Math.max(0, (e.capacity || 0) - (e.registeredCount || 0))}`;
      });
      for (const e of targetList.slice(0, 3)) {
        links.push({ label: e.title, to: `/events/${e.id || e._id.toString()}` });
      }
      return {
        answer: `Registration rules from Eventify records:\n${ruleLines.join('\n')}\nTeam registrations count the team leader as 1 participant and disallow duplicate emails or USNs within a team.`,
        links,
        requiresConfirmation: false,
        unavailableInfo: [],
      };
    }

    // Default student response: upcoming events / search / locations & schedules
    const upcomingMatched = matched.filter(
      (e) => !['Cancelled', 'Completed', 'Past'].includes(e.status)
    );
    if (upcomingMatched.length === 0) {
      return {
        answer:
          'I could not find any upcoming campus events matching your query in the database right now.',
        links: [{ label: 'Browse All Events', to: '/events' }],
        requiresConfirmation: false,
        unavailableInfo: ['No matching upcoming events found'],
      };
    }
    const eventLines = upcomingMatched.map(
      (e) =>
        `• ${e.title} (${e.category}) — ${e.date} at ${e.time}, Venue: ${e.venue} | ${Math.max(0, (e.capacity || 0) - (e.registeredCount || 0))}/${e.capacity} seats available`
    );
    for (const e of upcomingMatched.slice(0, 4)) {
      links.push({ label: `View ${e.title}`, to: `/events/${e._id.toString()}` });
    }
    return {
      answer: `Here are the matching upcoming Eventify events:\n${eventLines.join('\n')}`,
      links,
      requiresConfirmation: false,
      unavailableInfo: [],
    };
  }

  // ---------- ADMIN / ORGANIZER FALLBACK ----------
  if (sensitive) {
    return {
      answer:
        'Administrative actions (approving/rejecting registrations, overwriting venue bookings, or rescheduling events) require explicit confirmation on their dedicated management pages and are never auto-executed from chat.',
      links: [
        { label: 'Manage Registrations', to: '/admin/registrations' },
        { label: 'Venue Bookings', to: '/admin/venues' },
      ],
      requiresConfirmation: true,
      unavailableInfo: [],
    };
  }

  if (/\b(pending|approval|approve)\b/i.test(q)) {
    const pCount = context.registrationSummary.pendingApprovals;
    return {
      answer:
        pCount > 0
          ? `There are currently ${pCount} pending registration(s) awaiting admin review across ${context.eventCount} permitted event(s).`
          : 'There are 0 pending registration approvals right now.',
      links: [{ label: 'Review Registrations', to: '/admin/registrations' }],
      requiresConfirmation: false,
      unavailableInfo: [],
    };
  }

  if (/\b(capacity|full|approaching|fill|seats)\b/i.test(q)) {
    if (context.approachingCapacity.length === 0) {
      return {
        answer:
          'No active upcoming events are currently at or above 75% capacity.',
        links: [{ label: 'Manage Events', to: '/admin/events' }],
        requiresConfirmation: false,
        unavailableInfo: [],
      };
    }
    const lines = context.approachingCapacity.map(
      (e) =>
        `• ${e.title} (${e.date}): ${e.registeredCount}/${e.capacity} (${e.utilizationPct}% filled)`
    );
    for (const e of context.approachingCapacity.slice(0, 3)) {
      links.push({ label: e.title, to: e.url });
    }
    return {
      answer: `Events approaching capacity (>= 75%):\n${lines.join('\n')}`,
      links,
      requiresConfirmation: false,
      unavailableInfo: [],
    };
  }

  if (/\b(conflict|overlap|schedule|venue booking)\b/i.test(q)) {
    if (context.schedulingConflicts.length === 0) {
      return {
        answer:
          'No overlapping confirmed venue bookings or same-slot event scheduling conflicts were detected across current records.',
        links: [{ label: 'Open Schedule Optimizer', to: '/admin/ai-schedule' }],
        requiresConfirmation: false,
        unavailableInfo: [],
      };
    }
    const lines = context.schedulingConflicts.map(
      (c) => `• ${c.date} @ ${c.venue}: "${c.first}" overlaps "${c.second}"`
    );
    return {
      answer: `Detected ${context.schedulingConflicts.length} scheduling conflict(s):\n${lines.join('\n')}`,
      links: [
        { label: 'AI Schedule Optimizer', to: '/admin/ai-schedule' },
        { label: 'Venue Bookings', to: '/admin/venues' },
      ],
      requiresConfirmation: false,
      unavailableInfo: [],
    };
  }

  if (/\b(feedback|rating|complaint|satisfaction)\b/i.test(q)) {
    if (context.feedbackSummary.totalReviews === 0) {
      return {
        answer: 'No verified attendee feedback submissions have been recorded yet.',
        links: [{ label: 'AI Feedback Insights', to: '/admin/ai-feedback' }],
        requiresConfirmation: false,
        unavailableInfo: ['No feedback records found in database'],
      };
    }
    return {
      answer: `Verified attendee feedback overview: ${context.feedbackSummary.totalReviews} review(s) with an average rating of ${context.feedbackSummary.averageRating}/5.`,
      links: [
        { label: 'Open AI Feedback Insights', to: '/admin/ai-feedback' },
        { label: 'Moderation Table', to: '/admin/feedback' },
      ],
      requiresConfirmation: false,
      unavailableInfo: [],
    };
  }

  if (/\b(attendance|check-in|present)\b/i.test(q)) {
    const rate =
      context.registrationSummary.totalApprovedParticipants > 0
        ? Math.round(
            (context.attendanceTotalVerified /
              context.registrationSummary.totalApprovedParticipants) *
              100
          )
        : 0;
    return {
      answer: `Attendance metrics: ${context.attendanceTotalVerified} verified check-in(s) across ${context.registrationSummary.totalApprovedParticipants} approved participant(s) (${rate}% check-in rate).`,
      links: [{ label: 'Attendance Analytics', to: '/admin/attendance' }],
      requiresConfirmation: false,
      unavailableInfo: [],
    };
  }

  return {
    answer: `Eventify Summary (${context.eventCount} event(s)): ${context.registrationSummary.totalRecords} total registration(s) (${context.registrationSummary.approvedCount} approved, ${context.registrationSummary.pendingApprovals} pending approval), ${context.attendanceTotalVerified} verified check-ins, ${context.approachingCapacity.length} event(s) >= 75% capacity, and ${context.schedulingConflicts.length} scheduling conflict(s).`,
    links: [
      { label: 'Manage Registrations', to: '/admin/registrations' },
      { label: 'Schedule Optimizer', to: '/admin/ai-schedule' },
    ],
    requiresConfirmation: false,
    unavailableInfo: unavailable,
  };
}

function validateLlmAssistantResponse(raw, allowedEventIds, defaultLinks) {
  if (!raw || typeof raw !== 'object') return null;
  const answer = String(raw.answer || '').trim();
  if (!answer || answer.length < 3) return null;

  const ALLOWED_PREFIXES = [
    '/events',
    '/student',
    '/admin',
    '/announcements',
    '/notifications',
    '/assistant',
    '/verify-certificate',
  ];

  const validatedLinks = [];
  if (Array.isArray(raw.links)) {
    for (const item of raw.links) {
      if (!item || typeof item !== 'object') continue;
      const to = String(item.to || '').trim();
      const label = String(item.label || '').trim();
      if (!label || !to.startsWith('/') || to.startsWith('//')) continue;
      if (!ALLOWED_PREFIXES.some((p) => to === p || to.startsWith(`${p}/`))) {
        continue;
      }

      const evtMatch = to.match(/^\/events\/([a-f\d]{24})$/i);
      if (evtMatch && !allowedEventIds.has(evtMatch[1])) {
        // Strip hallucinated or unauthorized event link
        continue;
      }
      validatedLinks.push({ label, to });
    }
  }

  const unavailableInfo = Array.isArray(raw.unavailableInfo)
    ? raw.unavailableInfo.map((s) => String(s || '').trim()).filter(Boolean)
    : [];

  return {
    answer,
    links: validatedLinks.length > 0 ? validatedLinks : defaultLinks,
    requiresConfirmation: Boolean(raw.requiresConfirmation),
    unavailableInfo,
  };
}

export async function askEventifyAssistant(query, user) {
  const cleanQuery = String(query || '').trim();
  if (cleanQuery.length < 2) {
    throw new ApiError(400, 'Please enter a question for Eventify Assistant.');
  }
  if (cleanQuery.length > 600) {
    throw new ApiError(400, 'Assistant query must be 600 characters or fewer.');
  }

  const quota = await consumeAiQuota(user._id, 'assistant');
  const sensitive = detectSensitiveAction(cleanQuery);

  let context;
  let scopedEvents = [];

  if (user.role === 'student') {
    const email = user.email.toLowerCase();
    const [events, myRegistrations, myPasses, myCertificates, announcements] =
      await Promise.all([
        Event.find({ status: { $ne: 'Cancelled' } }).sort({ date: 1 }),
        Registration.find({
          $or: [
            { submittedBy: user._id },
            { submittedByEmail: email },
            { 'participant.email': email },
            { 'teamLeader.email': email },
            { 'members.email': email },
          ],
        }).populate('eventId', 'title date time venue category'),
        EventPass.find({ ownerUserId: user._id }).populate(
          'eventId',
          'title date venue'
        ),
        Certificate.find({
          $or: [{ userId: user._id }, { recipientEmail: email }],
        }).populate('eventId', 'title date'),
        Announcement.find({ status: 'published' })
          .populate('eventId', 'title')
          .sort({ isPinned: -1, publishedAt: -1 })
          .limit(20),
      ]);

    // Filter announcements to those relevant to student department/year or campus-wide
    const visibleAnnouncements = announcements.filter((a) => {
      if (a.targetAudience === 'all') return true;
      if (
        Array.isArray(a.targetDepartments) &&
        a.targetDepartments.length > 0 &&
        !a.targetDepartments.includes(user.department)
      ) {
        return false;
      }
      if (
        Array.isArray(a.targetYears) &&
        a.targetYears.length > 0 &&
        !a.targetYears.includes(user.year)
      ) {
        return false;
      }
      return true;
    });

    scopedEvents = events;
    context = buildStudentContextPayload({
      studentUser: user,
      events,
      myRegistrations,
      myPasses,
      myCertificates,
      announcements: visibleAnnouncements,
    });
  } else {
    // Admin gets all records; Organizer gets strictly managedEventIds / createdBy / organizer name
    const allEvents = await Event.find().sort({ date: 1 });
    scopedEvents =
      user.role === 'admin'
        ? allEvents
        : allEvents.filter((evt) => {
            const idStr = evt._id.toString();
            const managed =
              Array.isArray(user.managedEventIds) &&
              user.managedEventIds.some((id) => id.toString() === idStr);
            const created =
              evt.createdBy && evt.createdBy.toString() === user._id.toString();
            const orgName =
              evt.organizer &&
              user.name &&
              evt.organizer.trim().toLowerCase() === user.name.trim().toLowerCase();
            return Boolean(managed || created || orgName);
          });

    const allowedIds = scopedEvents.map((e) => e._id);
    const [registrations, attendanceCount, feedbackRows, bookings] =
      await Promise.all([
        Registration.find({ eventId: { $in: allowedIds } }).select(
          'eventId status participantCount'
        ),
        Attendance.countDocuments({
          eventId: { $in: allowedIds },
          status: { $in: ['present', 'checked-in'] },
        }),
        Feedback.find({
          eventId: { $in: allowedIds },
          status: 'visible',
        }).select('rating'),
        VenueBooking.find({
          status: 'approved',
          ...(user.role === 'organizer' ? { eventId: { $in: allowedIds } } : {}),
        }).populate('venueId', 'name'),
      ]);

    const avgRating =
      feedbackRows.length > 0
        ? Math.round(
            (feedbackRows.reduce((s, f) => s + f.rating, 0) /
              feedbackRows.length) *
              10
          ) / 10
        : 0;

    context = buildAdminOrOrganizerContext({
      actorUser: user,
      events: scopedEvents,
      registrations,
      attendanceCount,
      feedbackStats: {
        totalReviews: feedbackRows.length,
        averageRating: avgRating,
      },
      bookings,
    });
  }

  const allowedEventIdSet = new Set(scopedEvents.map((e) => e._id.toString()));
  const fallback = buildFallbackAssistantReply({
    query: cleanQuery,
    context,
    events: scopedEvents,
  });

  if (sensitive) {
    return {
      ...fallback,
      engine: 'policy-guard',
      role: user.role,
      quota,
    };
  }

  try {
    const llmRaw = await invokeStructuredAi({
      moduleName: 'assistant',
      systemPrompt:
        'You are the Eventify Campus Assistant. Answer ONLY using the facts in context. Never fabricate events, statistics, approvals, or another student data. Always respond with valid JSON: {"answer":"...","links":[{"label":"...","to":"/events/<valid_id> or portal path"}],"unavailableInfo":["..."],"requiresConfirmation":false}.',
      userPayload: {
        question: cleanQuery,
        context,
      },
    });

    const validated = validateLlmAssistantResponse(
      llmRaw,
      allowedEventIdSet,
      fallback.links
    );
    if (validated) {
      return {
        ...validated,
        engine: 'llm',
        role: user.role,
        quota,
      };
    }
  } catch {
    // Fall back deterministically whenever LLM fails or times out
  }

  return {
    ...fallback,
    engine: 'fallback',
    role: user.role,
    quota,
  };
}
