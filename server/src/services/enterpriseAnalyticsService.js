import { Attendance } from '../models/Attendance.js';
import { Certificate } from '../models/Certificate.js';
import { Event } from '../models/Event.js';
import { Feedback } from '../models/Feedback.js';
import { PointTransaction } from '../models/PointTransaction.js';
import { Registration } from '../models/Registration.js';
import { User } from '../models/User.js';
import { UserBadge } from '../models/UserBadge.js';
import { Venue } from '../models/Venue.js';
import { VenueBooking } from '../models/VenueBooking.js';
import { VolunteerApplication } from '../models/VolunteerApplication.js';
import { WaitlistEntry } from '../models/WaitlistEntry.js';
import { findEventByIdOrLegacy } from './eventService.js';

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getParticipantsList(reg) {
  if (reg.registrationType === 'team') {
    return [reg.teamLeader, ...(reg.members || [])].filter(Boolean);
  }
  return [reg.participant].filter(Boolean);
}

/**
 * Resolve matching Event ObjectIds once for shared date/category/event filters.
 */
async function resolveFilteredEventIds(filters = {}) {
  const eventQuery = {};
  if (filters.category && filters.category !== 'All') {
    eventQuery.category = filters.category;
  }
  if (filters.eventId && filters.eventId !== 'All') {
    const evt = await findEventByIdOrLegacy(filters.eventId);
    if (evt) {
      eventQuery._id = evt._id;
    } else {
      return { events: [], eventIds: [], eventMap: new Map() };
    }
  }
  if (filters.startDate || filters.endDate) {
    eventQuery.date = {};
    if (filters.startDate) eventQuery.date.$gte = String(filters.startDate).trim();
    if (filters.endDate) eventQuery.date.$lte = String(filters.endDate).trim();
  }

  const events = await Event.find(eventQuery).sort({ date: 1 });
  const eventIds = events.map((e) => e._id);
  const eventMap = new Map(events.map((e) => [e._id.toString(), e]));
  return { events, eventIds, eventMap };
}

/**
 * MODULE 1: Advanced Enterprise Analytics
 * Accurately separates Registrations vs People/Unique Participants vs Attendance logs.
 */
export async function getAdvancedAdminAnalytics(filters = {}) {
  const { events, eventIds, eventMap } = await resolveFilteredEventIds(filters);
  const hasEventScope = Boolean(
    (filters.category && filters.category !== 'All') ||
      (filters.eventId && filters.eventId !== 'All') ||
      filters.startDate ||
      filters.endDate
  );

  const eventScopeFilter = hasEventScope ? { eventId: { $in: eventIds } } : {};

  const regDateFilter = { ...eventScopeFilter };
  if (filters.startDate || filters.endDate) {
    // Allow registrations whose event OR registeredAt falls inside range when scoped by events
  }

  const [
    registrations,
    attendances,
    waitlistCounts,
    volunteerApps,
    feedbackAgg,
    feedbackDistAgg,
    certStatsAgg,
    activeVenues,
    approvedBookings,
  ] = await Promise.all([
    Registration.find(regDateFilter).select(
      'eventId registrationType participantCount status registeredAt participant teamLeader members'
    ),
    Attendance.find({
      ...eventScopeFilter,
      status: { $in: ['present', 'checked-in'] },
    }).select('eventId participantEmail department academicYear checkedInAt'),
    WaitlistEntry.aggregate([
      {
        $match: {
          ...eventScopeFilter,
          status: { $in: ['waiting', 'offered'] },
        },
      },
      {
        $group: {
          _id: null,
          entries: { $sum: 1 },
          waitlistedParticipants: { $sum: '$participantCount' },
        },
      },
    ]),
    VolunteerApplication.find({
      ...eventScopeFilter,
      status: { $in: ['approved', 'assigned', 'accepted', 'completed'] },
    }).select('eventId userId status hoursWorked completionVerified'),
    Feedback.aggregate([
      { $match: { ...eventScopeFilter, status: 'visible' } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          avgRating: { $avg: '$rating' },
        },
      },
    ]),
    Feedback.aggregate([
      { $match: { ...eventScopeFilter, status: 'visible' } },
      { $group: { _id: '$rating', count: { $sum: 1 } } },
    ]),
    Certificate.aggregate([
      { $match: { ...eventScopeFilter } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    Venue.find({ status: 'active' }).select('name capacity'),
    VenueBooking.find({
      ...((filters.eventId && filters.eventId !== 'All') ||
      (filters.category && filters.category !== 'All')
        ? { eventId: { $in: eventIds } }
        : {}),
      ...(hasEventScope && filters.startDate ? { date: { $gte: filters.startDate } } : {}),
      ...(hasEventScope && filters.endDate
        ? {
            date: {
              ...(filters.startDate ? { $gte: filters.startDate } : {}),
              $lte: filters.endDate,
            },
          }
        : {}),
      status: 'approved',
    }).select('venueId startMinutes endMinutes expectedParticipants'),
  ]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const upcomingEvents = events.filter(
    (e) =>
      !['Completed', 'Past', 'Cancelled'].includes(e.status) &&
      (!e.date || e.date >= todayIso)
  ).length;
  const completedEvents = events.filter(
    (e) => e.status === 'Completed' || e.status === 'Past' || (e.date && e.date < todayIso && e.status !== 'Cancelled')
  ).length;

  // Separate registration records vs people vs unique participants vs attendance records
  const activeRegs = registrations.filter((r) =>
    ['pending', 'approved'].includes(r.status)
  );
  const approvedRegs = registrations.filter((r) => r.status === 'approved');

  const uniqueEmailsActive = new Set();
  let individualParticipants = 0;
  let teamParticipants = 0;
  let totalParticipantSlots = 0;

  const deptSetMap = new Map();
  const regTrendMap = new Map();
  const statusMap = new Map([
    ['approved', { count: 0, participants: 0 }],
    ['pending', { count: 0, participants: 0 }],
    ['rejected', { count: 0, participants: 0 }],
    ['cancelled', { count: 0, participants: 0 }],
  ]);

  for (const r of registrations) {
    const pCount = Number(r.participantCount) || 1;
    const stEntry = statusMap.get(r.status) || { count: 0, participants: 0 };
    stEntry.count += 1;
    stEntry.participants += pCount;
    statusMap.set(r.status, stEntry);

    if (!['pending', 'approved'].includes(r.status)) continue;

    totalParticipantSlots += pCount;
    if (r.registrationType === 'team') {
      teamParticipants += pCount;
    } else {
      individualParticipants += pCount;
    }

    const day = r.registeredAt
      ? new Date(r.registeredAt).toISOString().slice(0, 10)
      : '';
    if (day) {
      const t = regTrendMap.get(day) || { registrations: 0, participants: 0 };
      t.registrations += 1;
      t.participants += pCount;
      regTrendMap.set(day, t);
    }

    for (const person of getParticipantsList(r)) {
      const email = String(person.email || '').trim().toLowerCase();
      if (email) uniqueEmailsActive.add(email);
      const dept = String(person.department || 'Unspecified').trim() || 'Unspecified';
      if (!deptSetMap.has(dept)) {
        deptSetMap.set(dept, {
          department: dept,
          participants: 0,
          uniqueEmails: new Set(),
          attendees: 0,
        });
      }
      const dObj = deptSetMap.get(dept);
      dObj.participants += 1;
      if (email) dObj.uniqueEmails.add(email);
    }
  }

  const approvedParticipantsDenominator = approvedRegs.reduce(
    (sum, r) => sum + (Number(r.participantCount) || 1),
    0
  );

  // Deduplicate attendees per event (`eventId::email`) so attendance records represent verified event attendees
  const uniqueAttKeys = new Set();
  const attTrendMap = new Map();
  const attendeesByEventMap = new Map();

  for (const att of attendances) {
    const key = `${att.eventId?.toString()}::${String(att.participantEmail || '').toLowerCase()}`;
    if (!uniqueAttKeys.has(key)) {
      uniqueAttKeys.add(key);
      const eId = att.eventId?.toString();
      if (eId) {
        attendeesByEventMap.set(eId, (attendeesByEventMap.get(eId) || 0) + 1);
      }
      const dept = String(att.department || 'Unspecified').trim() || 'Unspecified';
      if (!deptSetMap.has(dept)) {
        deptSetMap.set(dept, {
          department: dept,
          participants: 0,
          uniqueEmails: new Set(),
          attendees: 0,
        });
      }
      deptSetMap.get(dept).attendees += 1;
    }

    const attDay = att.checkedInAt
      ? new Date(att.checkedInAt).toISOString().slice(0, 10)
      : '';
    if (attDay) {
      attTrendMap.set(attDay, (attTrendMap.get(attDay) || 0) + 1);
    }
  }

  const totalAttendees = uniqueAttKeys.size;
  const attendancePercentage =
    approvedParticipantsDenominator > 0
      ? Math.min(
          100,
          Math.round((totalAttendees / approvedParticipantsDenominator) * 1000) / 10
        )
      : 0;

  // Volunteers
  const distinctVolunteerUsers = new Set();
  const volByEventMap = new Map();
  let volunteerVerifiedCount = 0;
  let volunteerHoursTotal = 0;

  for (const v of volunteerApps) {
    if (v.userId) distinctVolunteerUsers.add(v.userId.toString());
    if (v.completionVerified) volunteerVerifiedCount += 1;
    volunteerHoursTotal += Number(v.hoursWorked) || 0;

    const eId = v.eventId?.toString();
    if (eId) {
      const curr = volByEventMap.get(eId) || { volunteers: 0, hoursWorked: 0 };
      curr.volunteers += 1;
      curr.hoursWorked += Number(v.hoursWorked) || 0;
      volByEventMap.set(eId, curr);
    }
  }

  // Certificates
  const certTotals = certStatsAgg.reduce(
    (acc, row) => {
      acc.total += row.count;
      if (row._id === 'active') acc.active += row.count;
      return acc;
    },
    { active: 0, total: 0 }
  );

  // Venue utilization: booked seat-ratio across approved bookings or active venues with bookings
  const totalVenueCapacity = activeVenues.reduce((s, v) => s + (v.capacity || 0), 0);
  const bookedVenueIds = new Set(approvedBookings.map((b) => b.venueId?.toString()));
  const bookedMinutesTotal = approvedBookings.reduce(
    (s, b) => s + Math.max(0, (b.endMinutes || 0) - (b.startMinutes || 0)),
    0
  );
  // Assuming 10 operational hours/day baseline per active venue across scheduled days
  const bookingDaysCount = Math.max(
    1,
    events.filter((e) => e.status !== 'Cancelled').length
  );
  const venueUtilizationPercent =
    activeVenues.length > 0 && approvedBookings.length > 0
      ? Math.min(
          100,
          Math.round(
            (bookedMinutesTotal /
              Math.max(1, activeVenues.length * 600 * Math.min(5, bookingDaysCount))) *
              1000
          ) / 10
        )
      : totalVenueCapacity > 0 && bookedVenueIds.size > 0
        ? Math.round((bookedVenueIds.size / activeVenues.length) * 1000) / 10
        : 0;

  // Category & Event Popularity charts
  const catMap = new Map();
  const regsByEventMap = new Map();
  for (const r of activeRegs) {
    const eId = r.eventId?.toString();
    if (!eId) continue;
    const curr = regsByEventMap.get(eId) || { registrations: 0, participants: 0 };
    curr.registrations += 1;
    curr.participants += Number(r.participantCount) || 1;
    regsByEventMap.set(eId, curr);
  }

  for (const ev of events) {
    const cat = ev.category || 'Other';
    if (!catMap.has(cat)) {
      catMap.set(cat, { category: cat, events: 0, participants: 0 });
    }
    const cEntry = catMap.get(cat);
    cEntry.events += 1;
    cEntry.participants += regsByEventMap.get(ev._id.toString())?.participants || 0;
  }

  const popularCategories = Array.from(catMap.values()).sort(
    (a, b) => b.participants - a.participants
  );

  const eventPopularity = events
    .map((ev) => {
      const id = ev._id.toString();
      const rs = regsByEventMap.get(id) || { registrations: 0, participants: 0 };
      return {
        eventId: id,
        title: ev.title.length > 20 ? `${ev.title.slice(0, 20)}…` : ev.title,
        fullTitle: ev.title,
        registrations: rs.registrations,
        participants: rs.participants,
        attendees: attendeesByEventMap.get(id) || 0,
        capacity: ev.capacity || 0,
      };
    })
    .sort((a, b) => b.participants - a.participants)
    .slice(0, 10);

  const volunteerParticipation = Array.from(volByEventMap.entries()).map(
    ([eId, stats]) => {
      const ev = eventMap.get(eId);
      return {
        eventTitle: ev?.title
          ? ev.title.length > 18
            ? `${ev.title.slice(0, 18)}…`
            : ev.title
          : 'Campus Event',
        volunteers: stats.volunteers,
        hoursWorked: Math.round(stats.hoursWorked * 10) / 10,
      };
    }
  );

  const ratingCountMap = new Map(feedbackDistAgg.map((r) => [r._id, r.count]));
  const feedbackRatings = [5, 4, 3, 2, 1].map((stars) => ({
    rating: `${stars}★`,
    count: ratingCountMap.get(stars) || 0,
  }));

  const wlRow = waitlistCounts[0] || { entries: 0, waitlistedParticipants: 0 };
  const fbRow = feedbackAgg[0] || { count: 0, avgRating: 0 };

  return {
    summary: {
      totalEvents: events.length,
      upcomingEvents,
      completedEvents,
      totalRegistrations: registrations.length,
      activeRegistrations: activeRegs.length,
      totalParticipantSlots,
      uniqueParticipants: uniqueEmailsActive.size,
      individualParticipants,
      teamParticipants,
      totalAttendees,
      attendancePercentage,
      pendingRegistrations: statusMap.get('pending').count,
      rejectedRegistrations: statusMap.get('rejected').count,
      cancelledRegistrations: statusMap.get('cancelled').count,
      waitlistEntries: wlRow.entries,
      waitlistParticipants: wlRow.waitlistedParticipants,
      volunteerParticipants: distinctVolunteerUsers.size,
      volunteerVerifiedCompletions: volunteerVerifiedCount,
      volunteerHoursTotal: Math.round(volunteerHoursTotal * 10) / 10,
      averageRating: Math.round((fbRow.avgRating || 0) * 100) / 100,
      feedbackCount: fbRow.count || 0,
      certificatesGenerated: certTotals.active,
      certificatesTotal: certTotals.total,
      venueUtilizationPercent,
      activeVenuesCount: activeVenues.length,
      approvedBookingsCount: approvedBookings.length,
      popularCategories,
    },
    charts: {
      registrationsOverTime: Array.from(regTrendMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, vals]) => ({ date, ...vals })),
      attendanceTrends: Array.from(attTrendMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, attendees]) => ({ date, attendees })),
      departmentParticipation: Array.from(deptSetMap.values())
        .map((d) => ({
          department: d.department,
          participants: d.participants,
          uniqueParticipants: d.uniqueEmails.size,
          attendees: d.attendees,
        }))
        .sort((a, b) => b.participants - a.participants),
      categoryDistribution: popularCategories,
      registrationStatusDistribution: Array.from(statusMap.entries()).map(
        ([status, vals]) => ({
          status,
          count: vals.count,
          participants: vals.participants,
        })
      ),
      eventPopularity,
      volunteerParticipation,
      feedbackRatings,
    },
  };
}

/**
 * MODULE 4: Department-wise & Academic Year Reports
 */
export async function getDepartmentReports(filters = {}) {
  const { eventIds } = await resolveFilteredEventIds(filters);
  const hasEventScope = Boolean(
    (filters.category && filters.category !== 'All') ||
      (filters.startDate && filters.startDate.trim()) ||
      (filters.endDate && filters.endDate.trim())
  );
  const eventScopeFilter = hasEventScope ? { eventId: { $in: eventIds } } : {};

  const yearFilter =
    filters.academicYear && filters.academicYear !== 'All'
      ? String(filters.academicYear).trim()
      : '';

  const [
    registrations,
    attendances,
    volunteers,
    feedbacks,
    students,
    pointAgg,
    badgeAgg,
  ] = await Promise.all([
    Registration.find({
      ...eventScopeFilter,
      status: { $in: ['pending', 'approved'] },
    }).select('eventId registrationType participant teamLeader members registeredAt'),
    Attendance.find({
      ...eventScopeFilter,
      status: { $in: ['present', 'checked-in'] },
    }).select('eventId participantEmail department academicYear'),
    VolunteerApplication.find({
      ...eventScopeFilter,
      status: { $in: ['approved', 'assigned', 'accepted', 'completed'] },
    }).select('userId department academicYear hoursWorked completionVerified'),
    Feedback.find({ ...eventScopeFilter, status: 'visible' }).select(
      'department academicYear rating'
    ),
    User.find({ role: 'student' }).select('_id department year name'),
    PointTransaction.aggregate([
      ...(hasEventScope ? [{ $match: { eventId: { $in: eventIds } } }] : []),
      { $group: { _id: '$userId', points: { $sum: '$points' } } },
    ]),
    UserBadge.aggregate([
      { $group: { _id: '$userId', badges: { $sum: 1 } } },
    ]),
  ]);

  const deptStats = new Map();
  const yearStats = new Map();
  const trendMap = new Map();

  function ensureDept(deptRaw) {
    const dept = String(deptRaw || 'Unspecified').trim() || 'Unspecified';
    if (!deptStats.has(dept)) {
      deptStats.set(dept, {
        department: dept,
        registeredStudents: 0,
        uniqueEmailSet: new Set(),
        attendedSet: new Set(),
        eventParticipationSet: new Set(),
        volunteerUserSet: new Set(),
        volunteerVerifiedCount: 0,
        volunteerHours: 0,
        ratingSum: 0,
        feedbackCount: 0,
        leaderboardPoints: 0,
        totalBadges: 0,
      });
    }
    return deptStats.get(dept);
  }

  function ensureYear(yearRaw) {
    const yr = String(yearRaw || 'Unspecified').trim() || 'Unspecified';
    if (!yearStats.has(yr)) {
      yearStats.set(yr, {
        academicYear: yr,
        registeredStudents: 0,
        uniqueEmailSet: new Set(),
        attendedCount: 0,
        volunteerCount: 0,
        ratingSum: 0,
        feedbackCount: 0,
      });
    }
    return yearStats.get(yr);
  }

  for (const r of registrations) {
    const eId = r.eventId?.toString();
    const monthKey = r.registeredAt
      ? new Date(r.registeredAt).toISOString().slice(0, 7)
      : '';

    for (const p of getParticipantsList(r)) {
      const dept = String(p.department || 'Unspecified').trim() || 'Unspecified';
      const yr = String(p.academicYear || 'Unspecified').trim() || 'Unspecified';
      if (yearFilter && yr !== yearFilter) continue;

      const email = String(p.email || '').trim().toLowerCase();
      const d = ensureDept(dept);
      d.registeredStudents += 1;
      if (email) d.uniqueEmailSet.add(email);
      if (eId) d.eventParticipationSet.add(eId);

      const y = ensureYear(yr);
      y.registeredStudents += 1;
      if (email) y.uniqueEmailSet.add(email);

      if (monthKey) {
        const key = `${monthKey}::${dept}`;
        const t = trendMap.get(key) || { month: monthKey, department: dept, participants: 0 };
        t.participants += 1;
        trendMap.set(key, t);
      }
    }
  }

  const seenAttKeys = new Set();
  for (const a of attendances) {
    const yr = String(a.academicYear || 'Unspecified').trim() || 'Unspecified';
    if (yearFilter && yr !== yearFilter) continue;

    const dedupKey = `${a.eventId?.toString()}::${String(a.participantEmail || '').toLowerCase()}`;
    if (seenAttKeys.has(dedupKey)) continue;
    seenAttKeys.add(dedupKey);

    const d = ensureDept(a.department);
    d.attendedSet.add(dedupKey);
    if (a.eventId) d.eventParticipationSet.add(a.eventId.toString());

    const y = ensureYear(yr);
    y.attendedCount += 1;
  }

  for (const v of volunteers) {
    const yr = String(v.academicYear || 'Unspecified').trim() || 'Unspecified';
    if (yearFilter && yr !== yearFilter) continue;

    const d = ensureDept(v.department);
    if (v.userId) d.volunteerUserSet.add(v.userId.toString());
    if (v.completionVerified) d.volunteerVerifiedCount += 1;
    d.volunteerHours += Number(v.hoursWorked) || 0;

    const y = ensureYear(yr);
    y.volunteerCount += 1;
  }

  for (const f of feedbacks) {
    const yr = String(f.academicYear || 'Unspecified').trim() || 'Unspecified';
    if (yearFilter && yr !== yearFilter) continue;

    const d = ensureDept(f.department);
    d.ratingSum += Number(f.rating) || 0;
    d.feedbackCount += 1;

    const y = ensureYear(yr);
    y.ratingSum += Number(f.rating) || 0;
    y.feedbackCount += 1;
  }

  const ptsByUser = new Map(pointAgg.map((p) => [p._id.toString(), p.points]));
  const badgesByUser = new Map(badgeAgg.map((b) => [b._id.toString(), b.badges]));

  for (const st of students) {
    if (yearFilter && st.year !== yearFilter) continue;
    const deptName = String(st.department || 'Unspecified').trim() || 'Unspecified';
    if (hasEventScope && !deptStats.has(deptName)) continue;
    const d = ensureDept(deptName);
    const uid = st._id.toString();
    d.leaderboardPoints += ptsByUser.get(uid) || 0;
    d.totalBadges += badgesByUser.get(uid) || 0;
  }

  const departments = Array.from(deptStats.values())
    .map((d) => {
      const attendedCount = d.attendedSet.size;
      const attendanceRate =
        d.registeredStudents > 0
          ? Math.min(
              100,
              Math.round((attendedCount / d.registeredStudents) * 1000) / 10
            )
          : 0;
      const averageRating =
        d.feedbackCount > 0
          ? Math.round((d.ratingSum / d.feedbackCount) * 100) / 100
          : null;
      const smallSampleSize =
        d.uniqueEmailSet.size > 0 && d.uniqueEmailSet.size < 3;

      return {
        department: d.department,
        registeredStudents: d.registeredStudents,
        uniqueParticipants: d.uniqueEmailSet.size,
        attendedCount,
        attendanceRate,
        eventsParticipated: d.eventParticipationSet.size,
        volunteerCount: d.volunteerUserSet.size,
        volunteerVerifiedCount: d.volunteerVerifiedCount,
        volunteerHours: Math.round(d.volunteerHours * 10) / 10,
        averageRating,
        feedbackCount: d.feedbackCount,
        leaderboardPoints: d.leaderboardPoints,
        totalBadges: d.totalBadges,
        smallSampleSize,
      };
    })
    .sort((a, b) => b.registeredStudents - a.registeredStudents);

  const departmentLeaderboard = [...departments]
    .map((d) => ({
      department: d.department,
      leaderboardPoints: d.leaderboardPoints,
      totalBadges: d.totalBadges,
      uniqueParticipants: d.uniqueParticipants,
      smallSampleSize: d.smallSampleSize,
    }))
    .sort((a, b) => b.leaderboardPoints - a.leaderboardPoints);

  const academicYears = Array.from(yearStats.values())
    .map((y) => ({
      academicYear: y.academicYear,
      registeredStudents: y.registeredStudents,
      uniqueParticipants: y.uniqueEmailSet.size,
      attendedCount: y.attendedCount,
      volunteerCount: y.volunteerCount,
      averageRating:
        y.feedbackCount > 0
          ? Math.round((y.ratingSum / y.feedbackCount) * 100) / 100
          : null,
      feedbackCount: y.feedbackCount,
    }))
    .sort((a, b) => a.academicYear.localeCompare(b.academicYear));

  // Build trend array grouped by month
  const byMonth = new Map();
  for (const row of trendMap.values()) {
    if (!byMonth.has(row.month)) byMonth.set(row.month, { month: row.month, total: 0 });
    byMonth.get(row.month).total += row.participants;
  }

  return {
    departments,
    departmentLeaderboard,
    academicYears,
    participationTrends: Array.from(byMonth.values()).sort((a, b) =>
      a.month.localeCompare(b.month)
    ),
    smallSampleNotice: departments.some((d) => d.smallSampleSize)
      ? 'Departments with fewer than 3 unique participants are flagged as small-sample cohorts to avoid misleading comparisons.'
      : '',
  };
}

export async function exportDepartmentReportsCsv(filters = {}) {
  const report = await getDepartmentReports(filters);
  const headers = [
    'Department',
    'Registered Participants',
    'Unique Participants',
    'Attended',
    'Attendance Rate (%)',
    'Events Participated',
    'Volunteers',
    'Volunteer Hours',
    'Avg Feedback Rating',
    'Feedback Count',
    'Leaderboard Points',
    'Total Badges',
    'Small Sample Flag (<3)',
  ];

  const rows = report.departments.map((d) => [
    d.department,
    d.registeredStudents,
    d.uniqueParticipants,
    d.attendedCount,
    d.attendanceRate,
    d.eventsParticipated,
    d.volunteerCount,
    d.volunteerHours,
    d.averageRating ?? 'N/A',
    d.feedbackCount,
    d.leaderboardPoints,
    d.totalBadges,
    d.smallSampleSize ? 'Yes' : 'No',
  ]);

  return [headers, ...rows]
    .map((line) => line.map(escapeCsvCell).join(','))
    .join('\n');
}
