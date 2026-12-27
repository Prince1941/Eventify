import { ApiError } from '../middleware/errorMiddleware.js';
import { Attendance } from '../models/Attendance.js';
import { Event } from '../models/Event.js';
import { EventPrediction } from '../models/EventPrediction.js';
import { Registration } from '../models/Registration.js';
import { consumeAiQuota, invokeStructuredAi } from './aiProviderService.js';
import { findEventByIdOrLegacy } from './eventService.js';

const MODEL_VERSION = 'statistical-baseline-v1.0';
const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function getDayOfWeekLabel(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return '';
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? '' : DAY_NAMES[d.getUTCDay()];
}

function getDaysBetween(fromIso, toIso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromIso) || !/^\d{4}-\d{2}-\d{2}$/.test(toIso)) {
    return 0;
  }
  const a = new Date(`${fromIso}T00:00:00.000Z`);
  const b = new Date(`${toIso}T00:00:00.000Z`);
  return Math.round((b.getTime() - a.getTime()) / 86400_000);
}

export async function generatePopularityPrediction(eventIdParam, adminUser) {
  await consumeAiQuota(adminUser._id, 'popularity_prediction');

  const targetEvent = await findEventByIdOrLegacy(eventIdParam);
  if (!targetEvent) {
    throw new ApiError(404, 'Event not found.');
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const [otherEvents, allRegistrations, allAttendance] = await Promise.all([
    Event.find({
      _id: { $ne: targetEvent._id },
      status: { $ne: 'Cancelled' },
    }).sort({ date: -1 }),
    Registration.find({ status: { $in: ['approved', 'pending'] } }).select(
      'eventId status participantCount participant.department teamLeader.department createdAt'
    ),
    Attendance.find({ status: { $in: ['present', 'checked-in'] } }).select(
      'eventId'
    ),
  ]);

  const approvedParticipantsByEvent = new Map();
  const deptCounts = new Map();
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400_000);
  let targetGrowth7d = 0;

  for (const reg of allRegistrations) {
    const eId = reg.eventId?.toString();
    if (!eId) continue;

    if (eId === targetEvent._id.toString()) {
      if (reg.createdAt && reg.createdAt >= sevenDaysAgo) {
        targetGrowth7d += reg.participantCount || 1;
      }
    }

    if (reg.status === 'approved') {
      approvedParticipantsByEvent.set(
        eId,
        (approvedParticipantsByEvent.get(eId) || 0) + (reg.participantCount || 1)
      );
    }

    const dept =
      reg.participant?.department || reg.teamLeader?.department || '';
    if (dept) {
      deptCounts.set(dept, (deptCounts.get(dept) || 0) + (reg.participantCount || 1));
    }
  }

  const attendanceByEvent = new Map();
  for (const att of allAttendance) {
    const eId = att.eventId?.toString();
    if (!eId) continue;
    attendanceByEvent.set(eId, (attendanceByEvent.get(eId) || 0) + 1);
  }

  // Historical comparator pool: other events with existing registrations or completed dates
  const historicalPool = otherEvents.filter((ev) => {
    const eId = ev._id.toString();
    const hasActivity =
      (ev.registeredCount || 0) > 0 ||
      (approvedParticipantsByEvent.get(eId) || 0) > 0 ||
      (attendanceByEvent.get(eId) || 0) > 0 ||
      ev.status === 'Completed' ||
      ev.status === 'Past' ||
      (ev.date && ev.date < todayIso);
    return hasActivity;
  });

  const similarCategoryPool = historicalPool.filter(
    (ev) => ev.category === targetEvent.category
  );

  // Insufficient historical data guard: require at least 2 historical events to avoid fabricating numbers
  if (historicalPool.length < 2) {
    const insufficientReason = `Insufficient historical data: found ${historicalPool.length} comparable historical event(s), while at least 2 events with registration/attendance records are required to compute a statistical baseline.`;
    const savedInsufficient = await EventPrediction.create({
      eventId: targetEvent._id,
      modelVersion: MODEL_VERSION,
      engine: 'statistical',
      predictedAt: new Date(),
      sufficientData: false,
      insufficientDataReason: insufficientReason,
      expectedRegistrations: null,
      expectedAttendanceRange: { min: null, max: null },
      estimatedUtilizationPercent: null,
      confidence: 'insufficient_data',
      confidenceScore: 0,
      factors: [insufficientReason],
      baselineMetrics: {
        historicalEventsAnalyzed: historicalPool.length,
        similarCategoryEvents: similarCategoryPool.length,
        historicalAvgFillRate: 0,
        historicalAvgAttendanceRate: 0,
        dayOfWeek: getDayOfWeekLabel(targetEvent.date),
        registrationGrowth7d: targetGrowth7d,
        daysUntilDeadline: getDaysBetween(
          todayIso,
          targetEvent.registrationDeadline || targetEvent.date
        ),
        topDepartments: [],
      },
      createdBy: adminUser._id,
    });

    await savedInsufficient.populate('eventId', 'title category date capacity registeredCount status');
    return savedInsufficient;
  }

  const cohort = similarCategoryPool.length >= 2 ? similarCategoryPool : historicalPool;

  const fillRates = [];
  const attendanceRates = [];
  const targetDayOfWeek = getDayOfWeekLabel(targetEvent.date);
  const sameDayFillRates = [];

  for (const ev of cohort) {
    const eId = ev._id.toString();
    const cap = Math.max(1, Number(ev.capacity) || 1);
    const regCount = Math.max(
      Number(ev.registeredCount) || 0,
      approvedParticipantsByEvent.get(eId) || 0
    );
    const fillRate = Math.min(1, regCount / cap);
    fillRates.push(fillRate);

    if (getDayOfWeekLabel(ev.date) === targetDayOfWeek) {
      sameDayFillRates.push(fillRate);
    }

    const attended = attendanceByEvent.get(eId) || 0;
    if (regCount > 0 && attended > 0) {
      attendanceRates.push(Math.min(1, attended / regCount));
    }
  }

  const avgFillRate =
    fillRates.reduce((s, r) => s + r, 0) / Math.max(1, fillRates.length);
  const avgAttendanceRate =
    attendanceRates.length > 0
      ? attendanceRates.reduce((s, r) => s + r, 0) / attendanceRates.length
      : 0.72; // transparent baseline attendance factor when historical attendance logs are sparse

  const dayFactor =
    sameDayFillRates.length > 0
      ? sameDayFillRates.reduce((s, r) => s + r, 0) / sameDayFillRates.length / Math.max(0.1, avgFillRate)
      : 1;
  const boundedDayFactor = Math.max(0.85, Math.min(1.15, dayFactor));

  const deadlineIso = targetEvent.registrationDeadline || targetEvent.date;
  const daysUntilDeadline = getDaysBetween(todayIso, deadlineIso);
  const currentConfirmed = Number(targetEvent.registeredCount) || 0;
  const capacity = Math.max(1, Number(targetEvent.capacity) || 1);

  // Statistical baseline forecast: blend historical category fill curve + current confirmed momentum
  const baselineFromHistory = Math.round(capacity * avgFillRate * boundedDayFactor);
  const momentumProjection =
    daysUntilDeadline > 0
      ? Math.round(
          currentConfirmed +
            (targetGrowth7d / 7) * Math.min(daysUntilDeadline, 14) * 0.85
        )
      : currentConfirmed;

  const expectedRegistrations = Math.min(
    capacity,
    Math.max(
      currentConfirmed,
      currentConfirmed > 0
        ? Math.round(baselineFromHistory * 0.55 + momentumProjection * 0.45)
        : baselineFromHistory
    )
  );

  const estimatedUtilizationPercent = Math.round(
    (expectedRegistrations / capacity) * 100
  );

  const expectedAttendanceMid = Math.round(
    expectedRegistrations * avgAttendanceRate
  );
  const spreadMargin = cohort.length >= 4 ? 0.12 : 0.2;
  const attendanceMin = Math.max(
    0,
    Math.floor(expectedAttendanceMid * (1 - spreadMargin))
  );
  const attendanceMax = Math.min(
    expectedRegistrations,
    Math.ceil(expectedAttendanceMid * (1 + spreadMargin))
  );

  // Confidence scoring grounded strictly in sample size & observed attendance logs
  let confidenceScore = 40;
  confidenceScore += Math.min(30, cohort.length * 6);
  if (similarCategoryPool.length >= 2) confidenceScore += 15;
  if (attendanceRates.length >= 2) confidenceScore += 15;
  confidenceScore = Math.min(95, confidenceScore);

  const confidence =
    confidenceScore >= 75 ? 'high' : confidenceScore >= 55 ? 'medium' : 'low';

  const topDepartments = Array.from(deptCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([dept]) => dept);

  let factors = [
    `Historical cohort (${cohort.length} ${similarCategoryPool.length >= 2 ? targetEvent.category : 'campus'} events) averaged ${Math.round(avgFillRate * 100)}% seat utilization.`,
    `Historical attendance turn-up rate across tracked events is ${Math.round(avgAttendanceRate * 100)}%.`,
    `Scheduled on ${targetDayOfWeek || 'event date'} with ${daysUntilDeadline >= 0 ? `${daysUntilDeadline} day(s) until registration deadline` : 'registration deadline passed'}.`,
    `Recent 7-day registration momentum on this event: +${targetGrowth7d} participant(s) (confirmed count remains ${currentConfirmed}).`,
  ];
  if (topDepartments.length > 0) {
    factors.push(`Highest historical participation departments: ${topDepartments.join(', ')}.`);
  }

  let engine = 'statistical';
  try {
    const llmRaw = await invokeStructuredAi({
      moduleName: 'popularity_prediction',
      systemPrompt:
        'Explain event demand statistics concisely using ONLY the computed numbers provided. Never alter predicted numbers or invent data. Output JSON: {"factors":["..."]}.',
      userPayload: {
        eventTitle: targetEvent.title,
        category: targetEvent.category,
        capacity,
        confirmedRegistrations: currentConfirmed,
        expectedRegistrations,
        attendanceRange: { min: attendanceMin, max: attendanceMax },
        historicalEventsAnalyzed: cohort.length,
        avgFillPercent: Math.round(avgFillRate * 100),
        avgAttendancePercent: Math.round(avgAttendanceRate * 100),
        dayOfWeek: targetDayOfWeek,
        topDepartments,
      },
    });
    if (
      llmRaw &&
      Array.isArray(llmRaw.factors) &&
      llmRaw.factors.length > 0 &&
      llmRaw.factors.every(
        (f) =>
          typeof f === 'string' &&
          f.trim().length >= 5 &&
          f.trim().length <= 280 &&
          !f.includes('@')
      )
    ) {
      factors = llmRaw.factors.map((f) => f.trim()).slice(0, 5);
      engine = 'statistical+llm';
    }
  } catch {
    // Keep statistical factors cleanly on LLM unavailability
  }

  const saved = await EventPrediction.create({
    eventId: targetEvent._id,
    modelVersion: MODEL_VERSION,
    engine,
    predictedAt: new Date(),
    sufficientData: true,
    insufficientDataReason: '',
    expectedRegistrations,
    expectedAttendanceRange: {
      min: attendanceMin,
      max: Math.max(attendanceMin, attendanceMax),
    },
    estimatedUtilizationPercent,
    confidence,
    confidenceScore,
    factors,
    baselineMetrics: {
      historicalEventsAnalyzed: historicalPool.length,
      similarCategoryEvents: similarCategoryPool.length,
      historicalAvgFillRate: Math.round(avgFillRate * 1000) / 10,
      historicalAvgAttendanceRate: Math.round(avgAttendanceRate * 1000) / 10,
      dayOfWeek: targetDayOfWeek,
      registrationGrowth7d: targetGrowth7d,
      daysUntilDeadline,
      topDepartments,
    },
    createdBy: adminUser._id,
  });

  await saved.populate(
    'eventId',
    'title category date capacity registeredCount status registrationDeadline'
  );
  return saved;
}

export async function getPopularityPredictionsOverview(eventIdFilter = 'All') {
  const query = {};
  if (eventIdFilter && eventIdFilter !== 'All') {
    const evt = await findEventByIdOrLegacy(eventIdFilter);
    if (evt) query.eventId = evt._id;
  }

  const [predictions, attendanceAgg] = await Promise.all([
    EventPrediction.find(query)
      .populate(
        'eventId',
        'title category date capacity registeredCount status registrationDeadline'
      )
      .sort({ predictedAt: -1 })
      .limit(50),
    Attendance.aggregate([
      { $match: { status: { $in: ['present', 'checked-in'] } } },
      { $group: { _id: '$eventId', actualAttendance: { $sum: 1 } } },
    ]),
  ]);

  const attMap = new Map(
    attendanceAgg.map((a) => [a._id.toString(), a.actualAttendance])
  );

  // Latest snapshot per event for clean post-event Predicted vs Actual comparison
  const latestByEvent = new Map();
  for (const pred of predictions) {
    if (!pred.eventId) continue;
    const eId = pred.eventId._id.toString();
    if (!latestByEvent.has(eId)) {
      latestByEvent.set(eId, pred);
    }
  }

  const comparisons = Array.from(latestByEvent.values()).map((pred) => {
    const evt = pred.eventId;
    const actualRegistrations = Number(evt.registeredCount) || 0;
    const actualAttendance = attMap.get(evt._id.toString()) || 0;
    const registrationVariance =
      pred.sufficientData && pred.expectedRegistrations !== null
        ? actualRegistrations - pred.expectedRegistrations
        : null;
    const attendanceWithinRange =
      pred.sufficientData &&
      pred.expectedAttendanceRange?.min !== null &&
      pred.expectedAttendanceRange?.max !== null
        ? actualAttendance >= pred.expectedAttendanceRange.min &&
          actualAttendance <= pred.expectedAttendanceRange.max
        : null;

    return {
      predictionId: pred._id.toString(),
      eventId: evt._id.toString(),
      eventTitle: evt.title,
      category: evt.category,
      eventDate: evt.date,
      eventStatus: evt.status,
      capacity: evt.capacity,
      modelVersion: pred.modelVersion,
      predictedAt: pred.predictedAt,
      sufficientData: pred.sufficientData,
      expectedRegistrations: pred.expectedRegistrations,
      confirmedRegistrations: actualRegistrations,
      registrationVariance,
      expectedAttendanceRange: pred.expectedAttendanceRange,
      actualAttendance,
      attendanceWithinRange,
    };
  });

  return {
    predictions,
    comparisons,
  };
}
