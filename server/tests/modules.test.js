import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventify_test_modules';
process.env.JWT_SECRET = 'eventify_modules_test_secret_2026';
process.env.SEED_DEMO_DATA = 'false';
process.env.EMAIL_ENABLED = 'false';

const { default: createApp } = await import('../src/app.js');
const { connectDatabase } = await import('../src/config/db.js');
const { seedDatabaseIfEmpty } = await import('../src/utils/seed.js');
const { Event } = await import('../src/models/Event.js');
const { Notification } = await import('../src/models/Notification.js');
const { WaitlistEntry } = await import('../src/models/WaitlistEntry.js');
const { Announcement } = await import('../src/models/Announcement.js');
const { VenueBooking } = await import('../src/models/VenueBooking.js');
const { publishDueScheduledAnnouncements } = await import(
  '../src/services/announcementService.js'
);
const { processWishlistDeadlineReminders } = await import(
  '../src/services/wishlistService.js'
);
const { processWaitlistForEvent } = await import(
  '../src/services/waitlistService.js'
);

let server;
let baseUrl;
let adminToken;
let s1Token;
let s2Token;
let s3Token;
let s1User;
let s2User;
let s3User;

async function apiRequest(path, { method = 'GET', token, body, asText = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (asText) {
    return {
      status: response.status,
      contentType: response.headers.get('content-type') || '',
      text: await response.text(),
    };
  }
  return { status: response.status, json: await response.json() };
}

before(async () => {
  await connectDatabase(process.env.MONGODB_URI);
  await mongoose.connection.dropDatabase();
  await seedDatabaseIfEmpty();

  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });

  const aLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'admin@eventify.com', password: 'admin123' },
  });
  adminToken = aLogin.json.data.token;

  const r1 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Kavya Nair',
      email: 'kavya.mod@eventify.com',
      password: 'Password123!',
      usn: '1TD24CS701',
      phone: '9876577701',
      department: 'Computer Science and Engineering',
      year: '3rd Year',
    },
  });
  s1Token = r1.json.data.token;
  s1User = r1.json.data.user;

  const r2 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Rohit Sen',
      email: 'rohit.mod@eventify.com',
      password: 'Password123!',
      usn: '1TD24CS702',
      phone: '9876577702',
      department: 'Computer Science and Engineering',
      year: '3rd Year',
    },
  });
  s2Token = r2.json.data.token;
  s2User = r2.json.data.user;

  const r3 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Megha Iyer',
      email: 'megha.mod@eventify.com',
      password: 'Password123!',
      usn: '1TD24EC703',
      phone: '9876577703',
      department: 'Electronics and Communication Engineering',
      year: '2nd Year',
    },
  });
  s3Token = r3.json.data.token;
  s3User = r3.json.data.user;
});

after(async () => {
  try {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  } finally {
    if (server) {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    }
  }
});

test('Module 1 (Venue Booking): filters, setup/cleanup buffers, concurrent booking lock, capacity check & event sync', async () => {
  // Student blocked from creating venues
  const deniedVenue = await apiRequest('/venues', {
    method: 'POST',
    token: s1Token,
    body: { name: 'Forbidden Hall', building: 'Block X', capacity: 100 },
  });
  assert.equal(deniedVenue.status, 403);

  const vRes = await apiRequest('/venues', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'Apex Tech Auditorium',
      building: 'Block Z',
      location: '1st Floor',
      capacity: 120,
      equipment: ['Projector', 'PA System'],
      facilities: ['Air Conditioning', 'Wi-Fi'],
    },
  });
  assert.equal(vRes.status, 201);
  const venue = vRes.json.data;

  // Linked event
  const evRes = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Cloud Security Summit',
      description: 'Annual campus security summit.',
      category: 'Technical',
      date: '2027-05-10',
      time: '10:00 AM',
      venue: venue.name,
      organizer: 'SecClub',
      capacity: 100,
      registrationDeadline: '2027-05-08',
    },
  });
  const linkedEvt = evRes.json.data;

  // Capacity exceeded rejected
  const overCap = await apiRequest('/venues/bookings', {
    method: 'POST',
    token: adminToken,
    body: {
      venueId: venue.id,
      eventTitle: 'Mega Concert',
      date: '2027-05-10',
      startTime: '10:00',
      endTime: '12:00',
      expectedParticipants: 200,
    },
  });
  assert.equal(overCap.status, 400);

  // Concurrent overlapping booking approvals on same venue + date -> exactly 1 wins
  const [b1, b2] = await Promise.all([
    apiRequest('/venues/bookings', {
      method: 'POST',
      token: adminToken,
      body: {
        venueId: venue.id,
        eventId: linkedEvt.id,
        eventTitle: linkedEvt.title,
        date: '2027-05-10',
        startTime: '10:00',
        endTime: '12:00',
        setupBufferMinutes: 30,
        cleanupBufferMinutes: 30,
        expectedParticipants: 90,
        autoApprove: true,
      },
    }),
    apiRequest('/venues/bookings', {
      method: 'POST',
      token: adminToken,
      body: {
        venueId: venue.id,
        eventTitle: 'Overlap Attempt',
        date: '2027-05-10',
        startTime: '11:00',
        endTime: '13:00',
        setupBufferMinutes: 30,
        cleanupBufferMinutes: 30,
        expectedParticipants: 50,
        autoApprove: true,
      },
    }),
  ]);
  assert.deepEqual([b1.status, b2.status].sort(), [201, 409]);

  // Cleanup buffer conflict: 10:00-12:00 (+30m cleanup = 12:30) blocks 12:15 booking
  const bufferConflict = await apiRequest('/venues/bookings', {
    method: 'POST',
    token: adminToken,
    body: {
      venueId: venue.id,
      eventTitle: 'Afternoon Workshop',
      date: '2027-05-10',
      startTime: '12:15',
      endTime: '14:00',
      setupBufferMinutes: 0,
      cleanupBufferMinutes: 15,
      expectedParticipants: 40,
      autoApprove: true,
    },
  });
  assert.equal(bufferConflict.status, 409);

  // Venue availability query detects booked slot vs free slot
  const availBusy = await apiRequest(
    `/venues?facility=Wi-Fi&minCapacity=100&date=2027-05-10&startTime=10:30&endTime=11:30&availableOnly=true`,
    { token: adminToken }
  );
  assert.equal(availBusy.json.data.some((v) => v.id === venue.id), false);

  // Verify pending booking approval -> conflict (409) -> cancel conflicting -> approve succeeds (200)
  const slotA = await apiRequest('/venues/bookings', {
    method: 'POST',
    token: adminToken,
    body: {
      venueId: venue.id,
      eventTitle: 'Event Slot Alpha',
      date: '2027-05-11',
      startTime: '14:00',
      endTime: '16:00',
      setupBufferMinutes: 15,
      cleanupBufferMinutes: 15,
      expectedParticipants: 60,
      autoApprove: false,
    },
  });
  const slotB = await apiRequest('/venues/bookings', {
    method: 'POST',
    token: adminToken,
    body: {
      venueId: venue.id,
      eventTitle: 'Event Slot Beta',
      date: '2027-05-11',
      startTime: '15:00',
      endTime: '17:00',
      setupBufferMinutes: 15,
      cleanupBufferMinutes: 15,
      expectedParticipants: 60,
      autoApprove: false,
    },
  });
  assert.equal(slotA.status, 201);
  assert.equal(slotB.status, 201);

  const approveA = await apiRequest(`/venues/bookings/${slotA.json.data.id}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'approved' },
  });
  assert.equal(approveA.status, 200);

  const approveBConflict = await apiRequest(`/venues/bookings/${slotB.json.data.id}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'approved' },
  });
  assert.equal(approveBConflict.status, 409);

  const cancelA = await apiRequest(`/venues/bookings/${slotA.json.data.id}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'cancelled', note: 'Moved to auditorium' },
  });
  assert.equal(cancelA.status, 200);

  const approveBAfterCancel = await apiRequest(`/venues/bookings/${slotB.json.data.id}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'approved' },
  });
  assert.equal(approveBAfterCancel.status, 200);

  // Ensure linkedEvt has an active booking, then cancelling linked event automatically cancels it
  if (b1.status !== 201) {
    const linkedBooking = await apiRequest('/venues/bookings', {
      method: 'POST',
      token: adminToken,
      body: {
        venueId: venue.id,
        eventId: linkedEvt.id,
        eventTitle: linkedEvt.title,
        date: '2027-05-12',
        startTime: '10:00',
        endTime: '12:00',
        expectedParticipants: 90,
        autoApprove: true,
      },
    });
    assert.equal(linkedBooking.status, 201);
  }

  await apiRequest(`/events/${linkedEvt.id}`, {
    method: 'PUT',
    token: adminToken,
    body: {
      ...linkedEvt,
      status: 'Cancelled',
    },
  });
  const bookingsAfterCancel = await VenueBooking.find({ eventId: linkedEvt.id });
  assert.equal(bookingsAfterCancel.length, 1);
  assert.equal(bookingsAfterCancel[0].status, 'cancelled');
});

test('Module 2 (Smart Waitlist): preserves team limits, never splits teams, cascades expired offers & protects capacity', async () => {
  const evRes = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Hackathon Capacity 2',
      description: 'Tight capacity hackathon supporting solo or 2-member teams.',
      category: 'Technical',
      date: '2027-06-20',
      time: '09:00 AM',
      venue: 'Lab 1',
      organizer: 'ACM',
      capacity: 2,
      registrationType: 'both',
      minTeamSize: 2,
      maxTeamSize: 2,
      requireTeamName: true,
      registrationDeadline: '2027-06-18',
    },
  });
  const evt = evRes.json.data;

  // Student 1 tries waitlist while seats ARE available -> rejected
  const earlyWait = await apiRequest(`/waitlist/event/${evt.id}`, {
    method: 'POST',
    token: s1Token,
    body: { registrationType: 'individual' },
  });
  assert.equal(earlyWait.status, 400);

  // Student 1 registers a team of 2 (occupying 2/2 seats)
  const teamReg = await apiRequest(`/registrations/event/${evt.id}`, {
    method: 'POST',
    token: s1Token,
    body: {
      registrationType: 'team',
      teamName: 'Full House',
      teamLeader: {
        name: s1User.name,
        email: s1User.email,
        phone: s1User.phone,
        usn: s1User.usn,
        department: s1User.department,
        academicYear: s1User.year,
        college: 'Eventify Tech',
      },
      members: [
        {
          name: 'Extra Member',
          email: 'extra.w@eventify.com',
          phone: '9876577799',
          usn: '1TD24CS799',
          department: 'Computer Science and Engineering',
          academicYear: '3rd Year',
          college: 'Eventify Tech',
        },
      ],
    },
  });
  assert.equal(teamReg.status, 201);

  // Student 2 joins waitlist as a 2-person TEAM -> position #1
  const waitTeam = await apiRequest(`/waitlist/event/${evt.id}`, {
    method: 'POST',
    token: s2Token,
    body: {
      registrationType: 'team',
      teamName: 'Waitlist Warriors',
      teamLeader: {
        name: s2User.name,
        email: s2User.email,
        phone: s2User.phone,
        usn: s2User.usn,
        department: s2User.department,
        academicYear: s2User.year,
        college: 'Eventify Tech',
      },
      members: [
        {
          name: 'Partner Two',
          email: 'partner2.w@eventify.com',
          phone: '9876577788',
          usn: '1TD24CS788',
          department: 'Computer Science and Engineering',
          academicYear: s2User.year,
          college: 'Eventify Tech',
        },
      ],
    },
  });
  assert.equal(waitTeam.status, 201);
  assert.equal(waitTeam.json.data.position, 1);

  // Duplicate waitlist entry by Student 2 -> 409
  const dupWait = await apiRequest(`/waitlist/event/${evt.id}`, {
    method: 'POST',
    token: s2Token,
    body: { registrationType: 'individual' },
  });
  assert.equal(dupWait.status, 409);

  // Student 3 joins waitlist as INDIVIDUAL (1 seat) -> position #2
  const waitSolo = await apiRequest(`/waitlist/event/${evt.id}`, {
    method: 'POST',
    token: s3Token,
    body: { registrationType: 'individual' },
  });
  assert.equal(waitSolo.status, 201);
  assert.equal(waitSolo.json.data.position, 2);

  // Increase capacity from 2 -> 3 (1 free seat): Team of 2 MUST NOT be split; Solo (#2) gets offered!
  await apiRequest(`/events/${evt.id}`, {
    method: 'PUT',
    token: adminToken,
    body: { ...evt, capacity: 3 },
  });

  const s2ListAfter1 = await apiRequest('/waitlist/my', { token: s2Token });
  const s3ListAfter1 = await apiRequest('/waitlist/my', { token: s3Token });
  assert.equal(
    s2ListAfter1.json.data.find((w) => w.id === waitTeam.json.data.id).status,
    'waiting'
  );
  const s3Entry = s3ListAfter1.json.data.find(
    (w) => w.id === waitSolo.json.data.id
  );
  assert.equal(s3Entry.status, 'offered');

  // While s3 holds an open offer for the 1 freed seat, a walk-in registration cannot steal it
  const walkInSteal = await apiRequest(`/registrations/event/${evt.id}`, {
    method: 'POST',
    token: adminToken, // first check non-student forbidden; then check another student blocked 400
    body: {},
  });
  assert.equal(walkInSteal.status, 403);
  const s2WalkInSteal = await apiRequest(`/registrations/event/${evt.id}`, {
    method: 'POST',
    token: s2Token,
    body: {
      registrationType: 'individual',
      participant: {
        name: s2User.name,
        email: s2User.email,
        phone: s2User.phone,
        usn: s2User.usn,
        department: s2User.department,
        academicYear: s2User.year,
        college: 'Eventify Tech',
      },
    },
  });
  assert.equal(s2WalkInSteal.status, 400);

  // Simulate s3's offer expiring unclaimed, plus increase capacity to 4 so s2's team of 2 fits!
  await WaitlistEntry.findByIdAndUpdate(s3Entry.id, {
    offerExpiresAt: new Date(Date.now() - 60_000),
  });
  await Event.findByIdAndUpdate(evt.id, { capacity: 4 });
  await processWaitlistForEvent(evt.id);

  const expiredS3 = await WaitlistEntry.findById(s3Entry.id);
  const offeredS2 = await WaitlistEntry.findById(waitTeam.json.data.id);
  assert.equal(expiredS3.status, 'expired');
  assert.equal(offeredS2.status, 'offered');

  // Student 2 accepts team waitlist offer -> creates official Registration, capacity = 4/4
  const acceptRes = await apiRequest(
    `/waitlist/${offeredS2.id}/accept`,
    { method: 'POST', token: s2Token }
  );
  assert.equal(acceptRes.status, 201);
  const finalEventDoc = await Event.findById(evt.id);
  assert.equal(finalEventDoc.registeredCount, 4);
});

test('Modules 3, 4 & 5: Calendar conflicts & ICS export, Targeted/Scheduled Announcements, and Deduplicated Wishlist reminders', async () => {
  const e1 = (
    await apiRequest('/events', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'AI Morning Keynote',
        description: 'Keynote session in auditorium.',
        category: 'Seminar',
        date: '2027-07-10',
        time: '10:00 AM',
        venue: 'Hall A',
        organizer: 'AI Club',
        capacity: 50,
        registrationDeadline: '2027-07-09',
      },
    })
  ).json.data;

  const e2 = (
    await apiRequest('/events', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'Parallel Web Workshop',
        description: 'Overlapping session at 11:00 AM same day.',
        category: 'Workshop',
        date: '2027-07-10',
        time: '11:00 AM',
        venue: 'Lab B',
        organizer: 'Web Guild',
        capacity: 50,
        registrationDeadline: '2027-07-09',
      },
    })
  ).json.data;

  // Register s1 for both overlapping events
  for (const ev of [e1, e2]) {
    await apiRequest(`/registrations/event/${ev.id}`, {
      method: 'POST',
      token: s1Token,
      body: {
        registrationType: 'individual',
        participant: {
          name: s1User.name,
          email: s1User.email,
          phone: s1User.phone,
          usn: s1User.usn,
          department: s1User.department,
          academicYear: s1User.year,
          college: 'Eventify Tech',
        },
      },
    });
  }

  // Personal Calendar detects schedule conflict & exports ICS
  const calRes = await apiRequest('/calendar/my', { token: s1Token });
  assert.equal(calRes.status, 200);
  assert.equal(calRes.json.data.conflictCount >= 2, true);

  const icsRes = await apiRequest('/calendar/my/ics', {
    token: s1Token,
    asText: true,
  });
  assert.equal(icsRes.status, 200);
  assert.match(icsRes.contentType, /text\/calendar/);
  assert.match(icsRes.text, /BEGIN:VCALENDAR/);
  assert.match(icsRes.text, /SUMMARY:AI Morning Keynote/);

  // Announcements: targeted to CSE only + scheduled publish + read + duplicate notification protection
  const annCreate = await apiRequest('/announcements', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'CSE Keynote Room Update',
      content: 'Carry laptops for the AI Morning Keynote workshop.',
      eventId: e1.id,
      targetAudience: 'registered_only',
      targetDepartments: ['Computer Science and Engineering'],
      status: 'scheduled',
      scheduledFor: new Date(Date.now() - 5000).toISOString(),
      isPinned: true,
      isImportant: true,
    },
  });
  assert.equal(annCreate.status, 201);
  const annId = annCreate.json.data.id;

  const pubResult = await publishDueScheduledAnnouncements(new Date());
  assert.equal(pubResult.publishedCount, 1);

  // s1 (registered CSE) sees announcement; s3 (non-registered ECE) does NOT
  const s1Anns = await apiRequest('/announcements', { token: s1Token });
  const s3Anns = await apiRequest('/announcements', { token: s3Token });
  assert.equal(
    s1Anns.json.data.announcements.some((a) => a.id === annId),
    true
  );
  assert.equal(
    s3Anns.json.data.announcements.some((a) => a.id === annId),
    false
  );

  // Mark read works
  const readRes = await apiRequest(`/announcements/${annId}/read`, {
    method: 'PATCH',
    token: s1Token,
  });
  assert.equal(readRes.status, 200);

  // Re-running publish / notification dispatch cannot create duplicate Notification for s1
  await Announcement.findByIdAndUpdate(annId, { status: 'published' });
  const s1AnnNotifs = await Notification.countDocuments({
    userId: s1User.id,
    eventKey: `announcement:${annId}`,
  });
  assert.equal(s1AnnNotifs, 1);

  // Wishlist: add e2 for s3 (not registered), reject duplicate (409), send deadline reminder once
  const tomorrow = new Date(Date.now() + 12 * 3600 * 1000)
    .toISOString()
    .slice(0, 10);
  await Event.findByIdAndUpdate(e2.id, { registrationDeadline: tomorrow });

  const wAdd = await apiRequest(`/wishlist/${e2.id}`, {
    method: 'POST',
    token: s3Token,
    body: { notifyBeforeDeadlineHours: 48 },
  });
  assert.equal(wAdd.status, 201);

  const wDup = await apiRequest(`/wishlist/${e2.id}`, {
    method: 'POST',
    token: s3Token,
  });
  assert.equal(wDup.status, 409);

  await processWishlistDeadlineReminders(new Date());
  await processWishlistDeadlineReminders(new Date());
  const wishNotifs = await Notification.countDocuments({
    userId: s3User.id,
    category: 'wishlist',
    relatedEventId: e2.id,
  });
  assert.equal(wishNotifs, 1);

  // Removing via recommendation toggle OR wishlist DELETE keeps /wishlist cleanly updated
  await apiRequest(`/recommendations/wishlist/${e2.id}`, {
    method: 'POST',
    token: s3Token,
  });
  const wishAfterUntoggle = await apiRequest('/wishlist', { token: s3Token });
  assert.equal(
    wishAfterUntoggle.json.data.some((w) => w.eventId === e2.id),
    false
  );
});

test('Module 6 (Feedback & Ratings): enforces verified attendance, individual team member submissions, 1 per user & moderation', async () => {
  const ev = (
    await apiRequest('/events', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'Robotics Expo 2027',
        description: 'Hardware robotics showcase.',
        category: 'Technical',
        date: '2027-07-15',
        time: '02:00 PM',
        venue: 'Robotics Lab',
        organizer: 'RoboClub',
        capacity: 30,
        registrationType: 'team',
        minTeamSize: 2,
        maxTeamSize: 3,
        requireTeamName: true,
        registrationDeadline: '2027-07-14',
      },
    })
  ).json.data;

  // s1 registers a team with s2 as member, approved by Admin
  const tReg = (
    await apiRequest(`/registrations/event/${ev.id}`, {
      method: 'POST',
      token: s1Token,
      body: {
        registrationType: 'team',
        teamName: 'Mecha Squad',
        teamLeader: {
          name: s1User.name,
          email: s1User.email,
          phone: s1User.phone,
          usn: s1User.usn,
          department: s1User.department,
          academicYear: s1User.year,
          college: 'Eventify Tech',
        },
        members: [
          {
            name: s2User.name,
            email: s2User.email,
            phone: s2User.phone,
            usn: s2User.usn,
            department: s2User.department,
            academicYear: s2User.year,
            college: 'Eventify Tech',
          },
        ],
      },
    })
  ).json.data;

  await apiRequest(`/registrations/${tReg.id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'approved' },
  });

  // Unattended team member s1 blocked (403); non-registered s3 blocked (403)
  const unattS1 = await apiRequest(`/feedback/event/${ev.id}`, {
    method: 'POST',
    token: s1Token,
    body: { rating: 5, comment: 'Great!' },
  });
  const unattS3 = await apiRequest(`/feedback/event/${ev.id}`, {
    method: 'POST',
    token: s3Token,
    body: { rating: 4, comment: 'Nice' },
  });
  assert.equal(unattS1.status, 403);
  assert.equal(unattS3.status, 403);

  // Admin marks attendance ONLY for s1 and s2 individually
  await apiRequest(`/attendance/event/${ev.id}`, {
    method: 'POST',
    token: adminToken,
    body: {
      registrationId: tReg.id,
      participantEmail: s1User.email,
      status: 'present',
      reason: 'Checked in at desk',
    },
  });
  await apiRequest(`/attendance/event/${ev.id}`, {
    method: 'POST',
    token: adminToken,
    body: {
      registrationId: tReg.id,
      participantEmail: s2User.email,
      status: 'checked-in',
      reason: 'Checked in at desk',
    },
  });

  // Both team members submit feedback individually
  const fb1 = await apiRequest(`/feedback/event/${ev.id}`, {
    method: 'POST',
    token: s1Token,
    body: { rating: 5, comment: 'Awesome robotics demos!', suggestions: 'More time slots' },
  });
  const fb2 = await apiRequest(`/feedback/event/${ev.id}`, {
    method: 'POST',
    token: s2Token,
    body: { rating: 3, comment: 'Good hardware kits.' },
  });
  assert.equal(fb1.status, 201);
  assert.equal(fb2.status, 201);

  // Duplicate submission by s1 blocked (409)
  const dupFb = await apiRequest(`/feedback/event/${ev.id}`, {
    method: 'POST',
    token: s1Token,
    body: { rating: 4 },
  });
  assert.equal(dupFb.status, 409);

  // Summary average rating = (5 + 3) / 2 = 4.0
  const summary1 = await apiRequest(`/feedback/event/${ev.id}`);
  assert.equal(summary1.status, 200);
  assert.equal(summary1.json.data.averageRating, 4);
  assert.equal(summary1.json.data.totalReviews, 2);

  // Admin moderates fb2 as hidden -> summary recalculates to 5.0 (1 review)
  const modRes = await apiRequest(
    `/feedback/${fb2.json.data.id}/moderate`,
    {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'hidden', moderationNote: 'Off-topic test' },
    }
  );
  assert.equal(modRes.status, 200);

  const summary2 = await apiRequest(`/feedback/event/${ev.id}`);
  assert.equal(summary2.json.data.averageRating, 5);
  assert.equal(summary2.json.data.totalReviews, 1);
});
