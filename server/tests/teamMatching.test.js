import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

// Isolated test DB for parallel-safe test runs
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventify_test_team_matching';
process.env.JWT_SECRET = 'eventify_team_matching_test_secret_2026';
process.env.SEED_DEMO_DATA = 'false';

const { default: createApp } = await import('../src/app.js');
const { connectDatabase } = await import('../src/config/db.js');
const { seedDatabaseIfEmpty } = await import('../src/utils/seed.js');
const {
  resetTeamLlmClientForTesting,
  setTeamLlmClientForTesting,
} = await import('../src/services/teamMatchingService.js');

let server;
let baseUrl;
let tokenA;
let tokenB;
let tokenC;
let tokenD;
let userA;
let userB;
let userC;
let userD;
let adminToken;
let teamEvent;
let soloEvent;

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

  const s1 = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'student@eventify.com', password: 'student123' },
  });
  tokenA = s1.json.data.token;
  userA = s1.json.data.user;

  const s2 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Maya Krishnan',
      email: 'maya.tm@eventify.com',
      password: 'Password@123',
      usn: '1TD24CS601',
      phone: '9876546601',
      department: 'Information Science and Engineering',
      year: '3rd Year',
    },
  });
  tokenB = s2.json.data.token;
  userB = s2.json.data.user;

  const s3 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Arjun Nair',
      email: 'arjun.tm@eventify.com',
      password: 'Password@123',
      usn: '1TD24CS602',
      phone: '9876546602',
      department: 'Artificial Intelligence and Machine Learning',
      year: '3rd Year',
    },
  });
  tokenC = s3.json.data.token;
  userC = s3.json.data.user;

  const s4 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Kriti Joshi',
      email: 'kriti.tm@eventify.com',
      password: 'Password@123',
      usn: '1TD24CS603',
      phone: '9876546603',
      department: 'Computer Science and Engineering',
      year: '2nd Year',
    },
  });
  tokenD = s4.json.data.token;
  userD = s4.json.data.user;

  const aLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'admin@eventify.com', password: 'admin123' },
  });
  adminToken = aLogin.json.data.token;

  const evTeam = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Campus HackBuild 2027',
      description: 'Collaborative 24-hour software product sprint.',
      category: 'Technical',
      date: '2027-12-15',
      time: '09:00 AM',
      venue: 'Innovation Hub',
      organizer: 'ACM Student Chapter',
      capacity: 60,
      registrationType: 'team',
      minTeamSize: 2,
      maxTeamSize: 3,
      requireTeamName: true,
      registrationDeadline: '2027-12-14',
    },
  });
  teamEvent = evTeam.json.data;

  const evSolo = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Solo Essay Seminar',
      description: 'Individual seminar session.',
      category: 'Seminar',
      date: '2027-12-16',
      time: '02:00 PM',
      venue: 'Seminar Room',
      organizer: 'Literary Club',
      capacity: 40,
      registrationType: 'individual',
      registrationDeadline: '2027-12-15',
    },
  });
  soloEvent = evSolo.json.data;
});

after(async () => {
  resetTeamLlmClientForTesting();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Privacy & opt-in matching: opted-out users stay hidden, zero PII exposed, individual-only events rejected', async () => {
  // Individual-only event rejects team suggestions
  const soloCheck = await apiRequest(
    `/team-matching/suggestions/${soloEvent.id}`,
    { token: tokenA }
  );
  assert.equal(soloCheck.status, 400);

  // Student A opts in as Full-Stack Developer
  await apiRequest('/team-matching/profile', {
    method: 'PUT',
    token: tokenA,
    body: {
      optedIn: true,
      skills: ['React', 'Node.js'],
      interests: ['AI & ML', 'Sustainability'],
      preferredTopics: ['Campus Automation'],
      preferredRole: 'Full-Stack Developer',
      availability: 'Flexible',
      preferredTeamSize: 3,
    },
  });

  // Student B opts in with complementary skills & UI/UX Designer role
  await apiRequest('/team-matching/profile', {
    method: 'PUT',
    token: tokenB,
    body: {
      optedIn: true,
      skills: ['Figma', 'UI Design', 'CSS'],
      interests: ['AI & ML', 'Education'],
      preferredTopics: ['Campus Automation'],
      preferredRole: 'UI/UX Designer',
      availability: 'Flexible',
      preferredTeamSize: 3,
    },
  });

  // Student C creates profile with optedIn: false -> MUST remain hidden
  await apiRequest('/team-matching/profile', {
    method: 'PUT',
    token: tokenC,
    body: {
      optedIn: false,
      skills: ['Python', 'TensorFlow'],
      preferredRole: 'AI / ML Engineer',
    },
  });

  const suggRes = await apiRequest(
    `/team-matching/suggestions/${teamEvent.id}`,
    { token: tokenA }
  );
  assert.equal(suggRes.status, 200);
  const suggestions = suggRes.json.data.suggestions;

  // B appears, C does NOT appear
  assert.equal(suggestions.some((s) => s.userId === userB.id), true);
  assert.equal(suggestions.some((s) => s.userId === userC.id), false);

  // Zero private PII exposed in teammate suggestion JSON
  const bSuggestion = suggestions.find((s) => s.userId === userB.id);
  const serialized = JSON.stringify(bSuggestion);
  assert.equal(serialized.includes('maya.tm@eventify.com'), false);
  assert.equal(serialized.includes('9876546601'), false);
  assert.equal(serialized.includes('1TD24CS601'), false);
  assert.ok(bSuggestion.explanation.length > 5);

  // Optional LLM enhancement filters invalid IDs safely
  setTeamLlmClientForTesting(async (prompt) => {
    assert.equal(JSON.stringify(prompt).includes('maya.tm@eventify.com'), false);
    return {
      matches: [
        { userId: 'fake-user-id', score: 99, explanation: 'Invalid user' },
        {
          userId: userB.id,
          score: 94,
          explanation: 'Strong UI/UX design complement to React backend.',
        },
      ],
    };
  });
  const llmSugg = await apiRequest(
    `/team-matching/suggestions/${teamEvent.id}`,
    { token: tokenA }
  );
  assert.equal(llmSugg.json.data.engine, 'llm');
  assert.equal(
    llmSugg.json.data.suggestions.some((s) => s.userId === 'fake-user-id'),
    false
  );
  resetTeamLlmClientForTesting();
});

test('Team creation, invitation consent, duplicate/conflict prevention, team limits, leaving & final registration', async () => {
  // Student C creates Team 1 AND opts in Student C & D
  await apiRequest('/team-matching/profile', {
    method: 'PUT',
    token: tokenC,
    body: { optedIn: true, skills: ['Python', 'TensorFlow'] },
  });
  await apiRequest('/team-matching/profile', {
    method: 'PUT',
    token: tokenD,
    body: { optedIn: true, skills: ['Pitching', 'Go'] },
  });

  // Student A creates Team "Pixel Forge"
  const createTeamA = await apiRequest('/team-matching/teams', {
    method: 'POST',
    token: tokenA,
    body: {
      eventId: teamEvent.id,
      teamName: 'Pixel Forge',
      topic: 'AI Campus Navigator',
    },
  });
  assert.equal(createTeamA.status, 201);
  const teamAId = createTeamA.json.data.id;

  // Cannot finalize incomplete 1-person team (minTeamSize = 2)
  const prematureFinalize = await apiRequest(
    `/team-matching/teams/${teamAId}/finalize`,
    { method: 'POST', token: tokenA }
  );
  assert.equal(prematureFinalize.status, 400);

  // Admin can spot incomplete forming teams before finalization
  const adminTeamsPre = await apiRequest(
    `/team-matching/admin/teams?eventId=${teamEvent.id}`,
    { token: adminToken }
  );
  assert.equal(adminTeamsPre.status, 200);
  assert.equal(adminTeamsPre.json.data.summary.incompleteCount >= 1, true);
  assert.equal(adminTeamsPre.json.data.formingTeams[0].isIncomplete, true);

  // Student cannot invite opted-out user (temporarily remove D's profile -> 403)
  await apiRequest('/team-matching/profile', {
    method: 'DELETE',
    token: tokenD,
  });
  const inviteOptedOut = await apiRequest('/team-matching/invitations', {
    method: 'POST',
    token: tokenA,
    body: { teamId: teamAId, recipientUserId: userD.id },
  });
  assert.equal(inviteOptedOut.status, 403);

  // Restore D opt-in
  await apiRequest('/team-matching/profile', {
    method: 'PUT',
    token: tokenD,
    body: { optedIn: true, skills: ['Pitching', 'Go'] },
  });

  // Leader A invites B -> succeeds; duplicate invite to B returns 409
  const inviteB = await apiRequest('/team-matching/invitations', {
    method: 'POST',
    token: tokenA,
    body: { teamId: teamAId, recipientUserId: userB.id, message: 'Join us!' },
  });
  assert.equal(inviteB.status, 201);
  const inviteBId = inviteB.json.data.id;

  const dupInviteB = await apiRequest('/team-matching/invitations', {
    method: 'POST',
    token: tokenA,
    body: { teamId: teamAId, recipientUserId: userB.id },
  });
  assert.equal(dupInviteB.status, 409);

  // Sender A cannot accept B's invite without B's consent
  const selfAccept = await apiRequest(
    `/team-matching/invitations/${inviteBId}/respond`,
    { method: 'PATCH', token: tokenA, body: { decision: 'accept' } }
  );
  assert.equal(selfAccept.status, 403);

  // B accepts invitation -> B joins Pixel Forge (2/3)
  const bAccept = await apiRequest(
    `/team-matching/invitations/${inviteBId}/respond`,
    { method: 'PATCH', token: tokenB, body: { decision: 'accept' } }
  );
  assert.equal(bAccept.status, 200);
  assert.equal(bAccept.json.data.team.memberIds.length, 2);

  // C creates Team 2 and tries to invite B -> blocked because B is already in Pixel Forge on this event
  const createTeamC = await apiRequest('/team-matching/teams', {
    method: 'POST',
    token: tokenC,
    body: { eventId: teamEvent.id, teamName: 'Alpha Squad' },
  });
  const teamCId = createTeamC.json.data.id;

  const conflictInvite = await apiRequest('/team-matching/invitations', {
    method: 'POST',
    token: tokenC,
    body: { teamId: teamCId, recipientUserId: userB.id },
  });
  assert.equal(conflictInvite.status, 409);

  // A invites C? First C is in Team 2, so C leaves Team 2 (disbanded since empty) -> then joins A!
  await apiRequest(`/team-matching/teams/${teamCId}/leave`, {
    method: 'POST',
    token: tokenC,
  });

  // B also tests leaving Pixel Forge before finalization -> succeeds (1/3)
  const bLeave = await apiRequest(`/team-matching/teams/${teamAId}/leave`, {
    method: 'POST',
    token: tokenB,
  });
  assert.equal(bLeave.status, 200);

  // Now A invites C and D, both accept -> reaches maxTeamSize (3/3)
  const invC = await apiRequest('/team-matching/invitations', {
    method: 'POST',
    token: tokenA,
    body: { teamId: teamAId, recipientUserId: userC.id },
  });
  const invD = await apiRequest('/team-matching/invitations', {
    method: 'POST',
    token: tokenA,
    body: { teamId: teamAId, recipientUserId: userD.id },
  });
  await apiRequest(`/team-matching/invitations/${invC.json.data.id}/respond`, {
    method: 'PATCH',
    token: tokenC,
    body: { decision: 'accept' },
  });
  await apiRequest(`/team-matching/invitations/${invD.json.data.id}/respond`, {
    method: 'PATCH',
    token: tokenD,
    body: { decision: 'accept' },
  });

  // Inviting B now fails because maxTeamSize (3/3) is reached
  const overMaxInvite = await apiRequest('/team-matching/invitations', {
    method: 'POST',
    token: tokenA,
    body: { teamId: teamAId, recipientUserId: userB.id },
  });
  assert.equal(overMaxInvite.status, 409);

  // Leader A finalizes official team registration -> creates Registration with 3 participants
  const finalized = await apiRequest(
    `/team-matching/teams/${teamAId}/finalize`,
    { method: 'POST', token: tokenA }
  );
  assert.equal(finalized.status, 201);
  assert.equal(finalized.json.data.registration.participantCount, 3);
  assert.equal(finalized.json.data.registration.teamName, 'Pixel Forge');

  // Leaving a team AFTER registration is finalized is blocked
  const leaveAfterFinalize = await apiRequest(
    `/team-matching/teams/${teamAId}/leave`,
    { method: 'POST', token: tokenC }
  );
  assert.equal(leaveAfterFinalize.status, 400);

  // Student blocked from admin teams endpoint; Admin sees registered Pixel Forge team
  const studentAdminCheck = await apiRequest('/team-matching/admin/teams', {
    token: tokenA,
  });
  assert.equal(studentAdminCheck.status, 403);

  const adminTeamsPost = await apiRequest(
    `/team-matching/admin/teams?eventId=${teamEvent.id}`,
    { token: adminToken }
  );
  assert.equal(adminTeamsPost.status, 200);
  const regTeam = adminTeamsPost.json.data.registeredTeams.find(
    (t) => t.teamName === 'Pixel Forge'
  );
  assert.ok(regTeam);
  assert.equal(regTeam.memberCount, 3);
  assert.equal(regTeam.isSizeValid, true);
});
