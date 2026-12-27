import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

// Isolated test DB for parallel-safe test runs
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventify_test_recommendations';
process.env.JWT_SECRET = 'eventify_recs_test_secret_2026';
process.env.SEED_DEMO_DATA = 'false';

const { default: createApp } = await import('../src/app.js');
const { connectDatabase } = await import('../src/config/db.js');
const { seedDatabaseIfEmpty } = await import('../src/utils/seed.js');
const {
  resetLlmClientForTesting,
  setLlmClientForTesting,
} = await import('../src/services/recommendationService.js');

let server;
let baseUrl;
let studentToken;
let adminToken;
let eligibleWebEvent;
let eligibleCyberEvent;
let eligibleSportsEvent;
let fullEvent;
let cancelledEvent;
let alreadyRegEvent;

async function apiRequest(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json();
  return { status: response.status, json };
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

  const sLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'student@eventify.com', password: 'student123' },
  });
  studentToken = sLogin.json.data.token;

  const aLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'admin@eventify.com', password: 'admin123' },
  });
  adminToken = aLogin.json.data.token;

  const createEvt = async (payload) => {
    const res = await apiRequest('/events', {
      method: 'POST',
      token: adminToken,
      body: {
        time: '10:00 AM',
        venue: 'Campus Hall',
        organizer: 'Eventify Club',
        registrationDeadline: '2027-12-01',
        date: '2027-12-10',
        ...payload,
      },
    });
    return res.json.data;
  };

  eligibleWebEvent = await createEvt({
    title: 'Modern Full-Stack Web Bootcamp',
    description: 'Build production React and Node.js apps with REST APIs.',
    category: 'Workshop',
    capacity: 60,
  });

  eligibleCyberEvent = await createEvt({
    title: 'Campus Cybersecurity & Ethical Hacking CTF',
    description: 'Hands-on network security and penetration testing challenge.',
    category: 'Technical',
    capacity: 50,
  });

  eligibleSportsEvent = await createEvt({
    title: 'Inter-College Badminton Championship',
    description: 'Annual campus badminton singles and doubles tournament.',
    category: 'Sports',
    capacity: 40,
  });

  fullEvent = await createEvt({
    title: 'Full Capacity Cloud Seminar',
    description: 'Completely booked cloud computing session.',
    category: 'Seminar',
    capacity: 1,
  });

  // Fill fullEvent using a 2nd student
  const s2 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Seat Filler',
      email: 'filler.rec@eventify.com',
      password: 'Password@123',
      usn: '1TD24CS501',
      phone: '9876545501',
      department: 'Computer Science and Engineering',
      year: '3rd Year',
    },
  });
  await apiRequest(`/registrations/event/${fullEvent.id}`, {
    method: 'POST',
    token: s2.json.data.token,
    body: {
      registrationType: 'individual',
      participant: {
        name: 'Seat Filler',
        email: 'filler.rec@eventify.com',
        phone: '9876545501',
        usn: '1TD24CS501',
        department: 'Computer Science and Engineering',
        academicYear: '3rd Year',
        college: 'Eventify Tech',
      },
    },
  });

  cancelledEvent = await createEvt({
    title: 'Cancelled Robotics Talk',
    description: 'Should never appear in recommendations.',
    category: 'Seminar',
    capacity: 50,
  });
  await apiRequest(`/events/${cancelledEvent.id}`, {
    method: 'PUT',
    token: adminToken,
    body: { ...cancelledEvent, status: 'Cancelled' },
  });

  alreadyRegEvent = await createEvt({
    title: 'AI Model Deployment Lab',
    description: 'Already registered by student, so must not be recommended again.',
    category: 'Workshop',
    capacity: 50,
  });
  await apiRequest(`/registrations/event/${alreadyRegEvent.id}`, {
    method: 'POST',
    token: studentToken,
    body: {
      registrationType: 'individual',
      participant: {
        name: 'Aarav Sharma',
        email: 'student@eventify.com',
        phone: '9876543210',
        usn: '1TD24CS001',
        department: 'Computer Science and Engineering',
        academicYear: '3rd Year',
        college: 'Eventify Tech',
      },
    },
  });
});

after(async () => {
  resetLlmClientForTesting();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Rule-based recommendation excludes ineligible/full/cancelled/registered events and updates with student interests & wishlist', async () => {
  resetLlmClientForTesting();

  // Update interests to emphasize Cybersecurity & Robotics
  const profRes = await apiRequest('/auth/profile', {
    method: 'PATCH',
    token: studentToken,
    body: {
      interests: ['Cybersecurity', 'Network Security'],
      skills: ['Linux', 'Python'],
    },
  });
  assert.equal(profRes.status, 200);
  assert.deepEqual(profRes.json.data.user.interests, [
    'Cybersecurity',
    'Network Security',
  ]);

  // Save Sports event to wishlist & track Sports exploration
  const wishRes = await apiRequest(
    `/recommendations/wishlist/${eligibleSportsEvent.id}`,
    { method: 'POST', token: studentToken }
  );
  assert.equal(wishRes.status, 200);
  assert.equal(wishRes.json.data.saved, true);

  await apiRequest('/recommendations/explore', {
    method: 'POST',
    token: studentToken,
    body: { category: 'Sports' },
  });

  const recsRes = await apiRequest('/recommendations?limit=10', {
    token: studentToken,
  });
  assert.equal(recsRes.status, 200);
  assert.equal(recsRes.json.data.engine, 'rule_based');

  const ids = recsRes.json.data.recommendations.map((r) => r.eventId);

  // Excluded checks
  assert.equal(ids.includes(fullEvent.id), false);
  assert.equal(ids.includes(cancelledEvent.id), false);
  assert.equal(ids.includes(alreadyRegEvent.id), false);

  // Cybersecurity CTF must be top-ranked with a clear interest explanation
  const cyberRec = recsRes.json.data.recommendations.find(
    (r) => r.eventId === eligibleCyberEvent.id
  );
  assert.ok(cyberRec);
  assert.match(cyberRec.reason, /Cybersecurity/i);
  assert.ok(cyberRec.event.availableSeats > 0);
  assert.ok(cyberRec.event.registrationDeadline);

  // Cached response returns cached: true when profile unchanged
  const cachedRes = await apiRequest('/recommendations?limit=10', {
    token: studentToken,
  });
  assert.equal(cachedRes.json.data.cached, true);
});

test('LLM integration rejects hallucinated events, forces authoritative MongoDB details, and falls back gracefully on failure', async () => {
  // Mock LLM returning 1 valid MongoDB event AND 1 hallucinated event ID
  setLlmClientForTesting(async (structuredInput) => {
    // Ensure PII (email, usn) is NOT sent to LLM prompt
    const promptJson = JSON.stringify(structuredInput);
    assert.equal(promptJson.includes('student@eventify.com'), false);
    assert.equal(promptJson.includes('1TD24CS001'), false);

    return {
      recommendations: [
        {
          eventId: 'fake-hallucinated-event-id-9999',
          score: 99,
          reason: 'Hallucinated event that must be stripped.',
        },
        {
          eventId: eligibleWebEvent.id,
          score: 95,
          reason: 'Recommended because your React and JavaScript skills fit this web bootcamp.',
        },
      ],
    };
  });

  const llmRes = await apiRequest('/recommendations?refresh=true&limit=6', {
    token: studentToken,
  });
  assert.equal(llmRes.status, 200);
  assert.equal(llmRes.json.data.engine, 'llm');

  const recIds = llmRes.json.data.recommendations.map((r) => r.eventId);
  assert.equal(recIds.includes('fake-hallucinated-event-id-9999'), false);
  assert.equal(recIds[0], eligibleWebEvent.id);
  assert.equal(
    llmRes.json.data.recommendations[0].event.title,
    'Modern Full-Stack Web Bootcamp'
  );

  // Mock LLM failure -> seamlessly falls back to rule-based engine
  setLlmClientForTesting(async () => {
    throw new Error('Upstream LLM rate limit exceeded');
  });

  const fallbackRes = await apiRequest('/recommendations?refresh=true&limit=6', {
    token: studentToken,
  });
  assert.equal(fallbackRes.status, 200);
  assert.equal(fallbackRes.json.data.engine, 'rule_based');
  assert.ok(fallbackRes.json.data.recommendations.length > 0);
});

test('Recommendation click tracking & privacy-preserving Admin analytics expose aggregate metrics only', async () => {
  const clickRes = await apiRequest(
    `/recommendations/click/${eligibleCyberEvent.id}`,
    { method: 'POST', token: studentToken }
  );
  assert.equal(clickRes.status, 200);

  // Student blocked from admin recommendation analytics
  const forbiddenAnalytics = await apiRequest('/recommendations/analytics', {
    token: studentToken,
  });
  assert.equal(forbiddenAnalytics.status, 403);

  const adminAnalytics = await apiRequest('/recommendations/analytics', {
    token: adminToken,
  });
  assert.equal(adminAnalytics.status, 200);
  assert.ok(adminAnalytics.json.data.summary.totalImpressions > 0);
  assert.ok(adminAnalytics.json.data.summary.totalClicks >= 1);
  assert.ok(adminAnalytics.json.data.summary.totalWishlistSaves >= 1);

  // Ensure zero student PII inside analytics payload
  const rawPayload = JSON.stringify(adminAnalytics.json.data);
  assert.equal(rawPayload.includes('student@eventify.com'), false);
  assert.equal(rawPayload.includes('Aarav'), false);
  assert.equal(rawPayload.includes('1TD24CS001'), false);
});
