import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  LogOut,
  MailCheck,
  PlusCircle,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Wand2,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import Toast from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  ACADEMIC_YEAR_OPTIONS,
  DEPARTMENT_OPTIONS,
} from '../data/initialData';
import {
  createFormingTeam,
  finalizeTeamRegistration,
  getAllEvents,
  getMyTeamProfile,
  getMyTeamsAndInvites,
  getTeammateSuggestions,
  leaveFormingTeam,
  removeMyTeamProfile,
  respondTeamInvite,
  saveMyTeamProfile,
  sendTeamInvite,
} from '../services/eventService';

const ROLE_OPTIONS = [
  'Full-Stack Developer',
  'Frontend Developer',
  'Backend Developer',
  'AI / ML Engineer',
  'UI/UX Designer',
  'Team Lead & Presenter',
  'Hardware / IoT Engineer',
  'QA & Security',
];

const AVAILABILITY_OPTIONS = [
  'Flexible',
  'Weekends',
  'Weekdays',
  'Evenings',
  'Full-Time Hackathon',
];

const INVITE_STATUS_BADGES = {
  pending: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  accepted: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  rejected: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  cancelled: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
};

export default function FindMyTeamPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('suggestions');
  const [teamEvents, setTeamEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [suggestionsData, setSuggestionsData] = useState(null);
  const [myTeamsData, setMyTeamsData] = useState({
    teams: [],
    receivedInvitations: [],
    sentInvitations: [],
  });
  const [loading, setLoading] = useState(true);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  // Team matching profile form state
  const [optedIn, setOptedIn] = useState(true);
  const [displayName, setDisplayName] = useState(() => user?.name || '');
  const [department, setDepartment] = useState(
    () => user?.department || DEPARTMENT_OPTIONS[0]
  );
  const [academicYear, setAcademicYear] = useState(
    () => user?.year || ACADEMIC_YEAR_OPTIONS[0]
  );
  const [skillsText, setSkillsText] = useState(() =>
    Array.isArray(user?.skills) ? user.skills.join(', ') : ''
  );
  const [interestsText, setInterestsText] = useState(() =>
    Array.isArray(user?.interests) ? user.interests.join(', ') : ''
  );
  const [topicsText, setTopicsText] = useState('');
  const [preferredRole, setPreferredRole] = useState(ROLE_OPTIONS[0]);
  const [availability, setAvailability] = useState('Flexible');
  const [preferredTeamSize, setPreferredTeamSize] = useState(4);
  const [bio, setBio] = useState('');
  const [hasProfile, setHasProfile] = useState(false);

  // Create team form state
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamTopic, setNewTeamTopic] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [toast, setToast] = useState(null);

  const loadCoreData = useCallback(async () => {
    try {
      const [eventsList, profile, teamsRes] = await Promise.all([
        getAllEvents(),
        getMyTeamProfile().catch(() => null),
        getMyTeamsAndInvites().catch(() => ({
          teams: [],
          receivedInvitations: [],
          sentInvitations: [],
        })),
      ]);

      const eligibleEvents = eventsList.filter(
        (evt) =>
          evt.registrationType !== 'individual' &&
          !['Cancelled', 'Completed', 'Past', 'Closed'].includes(evt.status)
      );
      setTeamEvents(eligibleEvents);
      setSelectedEventId((prev) => prev || eligibleEvents[0]?.id || '');
      setMyTeamsData(teamsRes);

      if (profile) {
        setHasProfile(true);
        setOptedIn(Boolean(profile.optedIn));
        setDisplayName(profile.displayName || user?.name || '');
        setDepartment(profile.department || user?.department || '');
        setAcademicYear(profile.academicYear || user?.year || '');
        setSkillsText((profile.skills || []).join(', '));
        setInterestsText((profile.interests || []).join(', '));
        setTopicsText((profile.preferredTopics || []).join(', '));
        setPreferredRole(profile.preferredRole || ROLE_OPTIONS[0]);
        setAvailability(profile.availability || 'Flexible');
        setPreferredTeamSize(profile.preferredTeamSize || 4);
        setBio(profile.bio || '');
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  const loadSuggestions = useCallback(async (evtId) => {
    if (!evtId) return;
    setLoadingSuggestions(true);
    try {
      const data = await getTeammateSuggestions(evtId);
      setSuggestionsData(data);
    } catch {
      setSuggestionsData(null);
    } finally {
      setLoadingSuggestions(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(loadCoreData, 0);
    return () => clearTimeout(id);
  }, [loadCoreData]);

  useEffect(() => {
    if (!selectedEventId) return undefined;
    const id = setTimeout(() => loadSuggestions(selectedEventId), 0);
    return () => clearTimeout(id);
  }, [selectedEventId, loadSuggestions]);

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (busyKey) return;
    setBusyKey('profile');
    try {
      await saveMyTeamProfile({
        optedIn,
        displayName,
        department,
        academicYear,
        skills: skillsText,
        interests: interestsText,
        preferredTopics: topicsText,
        preferredRole,
        availability,
        preferredTeamSize: Number(preferredTeamSize),
        bio,
      });
      setHasProfile(true);
      await loadSuggestions(selectedEventId);
      setToast({
        type: 'success',
        title: 'Matching Profile Saved',
        message: optedIn
          ? 'Your opt-in profile is live and ready for compatible teammate matches.'
          : 'Profile saved with matching visibility turned off.',
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Save Failed', message: err.message });
    } finally {
      setBusyKey('');
    }
  }

  async function handleRemoveProfile() {
    if (busyKey) return;
    setBusyKey('remove_profile');
    try {
      await removeMyTeamProfile();
      setHasProfile(false);
      setOptedIn(false);
      await loadSuggestions(selectedEventId);
      setToast({
        type: 'info',
        title: 'Matching Profile Removed',
        message: 'You are no longer listed in teammate suggestions.',
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Error', message: err.message });
    } finally {
      setBusyKey('');
    }
  }

  async function handleCreateTeam(e) {
    e.preventDefault();
    if (!selectedEventId || !newTeamName.trim() || busyKey) return;
    setBusyKey('create_team');
    try {
      const created = await createFormingTeam({
        eventId: selectedEventId,
        teamName: newTeamName.trim(),
        topic: newTeamTopic.trim(),
      });
      setNewTeamName('');
      setNewTeamTopic('');
      await Promise.all([loadCoreData(), loadSuggestions(selectedEventId)]);
      setToast({
        type: 'success',
        title: 'Forming Team Created',
        message: `Team "${created.teamName}" is ready. Invite compatible teammates below.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Could Not Create Team',
        message: err.message,
      });
    } finally {
      setBusyKey('');
    }
  }

  async function handleInviteTeammate(candidate) {
    const activeLeaderTeam = (myTeamsData.teams || []).find(
      (t) =>
        t.status === 'forming' &&
        t.isLeader &&
        t.event?.id === selectedEventId
    );
    if (!activeLeaderTeam) {
      setToast({
        type: 'error',
        title: 'Create a Forming Team First',
        message:
          'Create your team for this event above before sending teammate invitations.',
      });
      return;
    }

    const key = `invite:${candidate.userId}`;
    if (busyKey) return;
    setBusyKey(key);
    try {
      await sendTeamInvite({
        teamId: activeLeaderTeam.id,
        recipientUserId: candidate.userId,
        message:
          inviteMessage.trim() ||
          `Hi ${candidate.displayName}, would you like to team up for "${activeLeaderTeam.teamName}"?`,
      });
      await loadCoreData();
      setToast({
        type: 'success',
        title: 'Invitation Sent',
        message: `In-app invitation sent to ${candidate.displayName}.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Invitation Blocked',
        message: err.message,
      });
    } finally {
      setBusyKey('');
    }
  }

  async function handleRespondInvite(invId, decision) {
    const key = `resp:${invId}`;
    if (busyKey) return;
    setBusyKey(key);
    try {
      await respondTeamInvite(invId, decision);
      await Promise.all([loadCoreData(), loadSuggestions(selectedEventId)]);
      setToast({
        type: decision === 'accept' ? 'success' : 'info',
        title: `Invitation ${decision === 'accept' ? 'Accepted' : 'Rejected'}`,
        message:
          decision === 'accept'
            ? 'You have joined the forming team.'
            : 'Invitation declined.',
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Action Failed',
        message: err.message,
      });
    } finally {
      setBusyKey('');
    }
  }

  async function handleLeaveTeam(teamId) {
    if (busyKey) return;
    setBusyKey(`leave:${teamId}`);
    try {
      await leaveFormingTeam(teamId);
      await Promise.all([loadCoreData(), loadSuggestions(selectedEventId)]);
      setToast({
        type: 'info',
        title: 'Left Team',
        message: 'You have left the forming team.',
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Error', message: err.message });
    } finally {
      setBusyKey('');
    }
  }

  async function handleFinalizeTeam(teamId) {
    if (busyKey) return;
    setBusyKey(`finalize:${teamId}`);
    try {
      const res = await finalizeTeamRegistration(teamId);
      await Promise.all([loadCoreData(), loadSuggestions(selectedEventId)]);
      setToast({
        type: 'success',
        title: 'Team Registration Submitted',
        message: `Official registration ${res.registration?.registrationCode} created and awaiting Admin approval.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Cannot Finalize Yet',
        message: err.message,
      });
    } finally {
      setBusyKey('');
    }
  }

  const selectedEvent = teamEvents.find((e) => e.id === selectedEventId);
  const myFormingTeamForEvent = (myTeamsData.teams || []).find(
    (t) => t.status === 'forming' && t.event?.id === selectedEventId
  );
  const pendingReceivedCount = (myTeamsData.receivedInvitations || []).filter(
    (i) => i.status === 'pending'
  ).length;

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
            <Wand2 className="h-3.5 w-3.5" />
            AI-Assisted Teammate Discovery
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            Find My Team
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Match with complementary opted-in teammates, send in-app invitations, and finalize event team registrations safely.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('suggestions')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === 'suggestions'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Find Teammates
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('teams')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === 'teams'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Teams &amp; Invites
            {pendingReceivedCount > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {pendingReceivedCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === 'profile'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Matching Profile
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading team matching workspace...
        </div>
      ) : activeTab === 'profile' ? (
        <form
          onSubmit={handleSaveProfile}
          className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                My Team-Matching Profile &amp; Privacy
              </h2>
              <p className="text-xs text-slate-500">
                Your phone number, USN, and personal email remain hidden from strangers. Only opted-in profiles appear in teammate suggestions.
              </p>
            </div>
            {hasProfile && (
              <button
                type="button"
                onClick={handleRemoveProfile}
                disabled={busyKey === 'remove_profile'}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove Profile
              </button>
            )}
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
            <div>
              <p className="text-sm font-bold text-indigo-950">
                Opt-in to Teammate Discovery
              </p>
              <p className="text-xs text-indigo-800">
                Allow other students in team events to see your skills, role, and send you in-app team invitations.
              </p>
            </div>
            <input
              type="checkbox"
              checked={optedIn}
              onChange={(e) => setOptedIn(e.target.checked)}
              className="h-5 w-5 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Display Name
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Preferred Team Role
              </label>
              <select
                value={preferredRole}
                onChange={(e) => setPreferredRole(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Department
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
              >
                {DEPARTMENT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Academic Year
              </label>
              <select
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
              >
                {ACADEMIC_YEAR_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Availability
              </label>
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                {AVAILABILITY_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Preferred Team Size
              </label>
              <input
                type="number"
                min={2}
                max={10}
                value={preferredTeamSize}
                onChange={(e) => setPreferredTeamSize(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Technical &amp; Domain Skills (comma-separated)
              </label>
              <input
                type="text"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="React, Python, Figma, Pitching, Node.js"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Areas of Interest (comma-separated)
              </label>
              <input
                type="text"
                value={interestsText}
                onChange={(e) => setInterestsText(e.target.value)}
                placeholder="AI & ML, Web Development, Cloud, Healthcare"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Preferred Project Topics (comma-separated)
              </label>
              <input
                type="text"
                value={topicsText}
                onChange={(e) => setTopicsText(e.target.value)}
                placeholder="Campus Automation, FinTech, EdTech, Sustainability"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Short Bio (no phone numbers or emails needed)
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Built 2 hackathon projects with React & FastAPI..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="submit"
              disabled={busyKey === 'profile'}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700 disabled:opacity-60"
            >
              {busyKey === 'profile' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" />
              )}
              Save Matching Profile
            </button>
          </div>
        </form>
      ) : activeTab === 'teams' ? (
        <div className="space-y-6">
          {/* Active Forming & Registered Teams */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              My Forming &amp; Registered Teams ({myTeamsData.teams.length})
            </h2>

            {myTeamsData.teams.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                You are not part of any matched teams yet. Create a team or accept an invitation to get started.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {myTeamsData.teams.map((team) => (
                  <div
                    key={team.id}
                    className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                            {team.teamCode}
                          </code>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                              team.status === 'registered'
                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                : 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                            }`}
                          >
                            {team.status}
                          </span>
                          {team.isLeader && (
                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                              Team Leader
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-slate-900">
                          {team.teamName}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {team.event?.title} • {team.memberCount}/
                          {team.maxTeamSize} members (min {team.minTeamSize})
                        </p>
                      </div>

                      {!team.isComplete && team.status === 'forming' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                          <AlertTriangle className="h-3 w-3" />
                          Needs {team.minTeamSize - team.memberCount} more
                        </span>
                      )}
                    </div>

                    <div className="mt-3 space-y-1.5">
                      {team.members.map((m) => (
                        <div
                          key={m.userId}
                          className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-slate-900">
                              {m.displayName}
                            </span>
                            <span className="ml-2 text-slate-500">
                              {m.department}
                              {m.academicYear ? ` • ${m.academicYear}` : ''}
                            </span>
                          </div>
                          {m.isLeader && (
                            <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                              Leader
                            </span>
                          )}
                        </div>
                      ))}
                    </div>

                    {team.status === 'registered' && team.registrationCode && (
                      <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                        Registered with ID {team.registrationCode}
                      </p>
                    )}

                    {team.status === 'forming' && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          disabled={Boolean(busyKey)}
                          onClick={() => handleLeaveTeam(team.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Leave Team
                        </button>

                        {team.isLeader && (
                          <button
                            type="button"
                            disabled={!team.isComplete || Boolean(busyKey)}
                            onClick={() => handleFinalizeTeam(team.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Finalize Registration
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Received & Sent Invitations */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                <MailCheck className="h-4 w-4 text-indigo-600" />
                Received Invitations ({myTeamsData.receivedInvitations.length})
              </h2>

              {myTeamsData.receivedInvitations.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No invitations received yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {myTeamsData.receivedInvitations.map((inv) => (
                    <div
                      key={inv.id}
                      className="rounded-xl border border-slate-200 p-3.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">
                            {inv.team?.teamName} — {inv.event?.title}
                          </p>
                          <p className="text-slate-500">
                            From {inv.sender?.displayName} ({inv.sender?.department})
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${
                            INVITE_STATUS_BADGES[inv.status] ||
                            INVITE_STATUS_BADGES.pending
                          }`}
                        >
                          {inv.status}
                        </span>
                      </div>
                      {inv.message && (
                        <p className="mt-2 rounded-lg bg-slate-50 p-2 text-slate-700">
                          {inv.message}
                        </p>
                      )}
                      {inv.status === 'pending' && (
                        <div className="mt-3 flex justify-end gap-2">
                          <button
                            type="button"
                            disabled={Boolean(busyKey)}
                            onClick={() => handleRespondInvite(inv.id, 'reject')}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-100"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyKey)}
                            onClick={() => handleRespondInvite(inv.id, 'accept')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Accept &amp; Join
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                <Send className="h-4 w-4 text-indigo-600" />
                Sent Invitations ({myTeamsData.sentInvitations.length})
              </h2>

              {myTeamsData.sentInvitations.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No invitations sent yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {myTeamsData.sentInvitations.map((inv) => (
                    <div
                      key={inv.id}
                      className="rounded-xl border border-slate-200 p-3.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">
                            To: {inv.recipient?.displayName}
                          </p>
                          <p className="text-slate-500">
                            Team {inv.team?.teamName} • {inv.event?.title}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${
                            INVITE_STATUS_BADGES[inv.status] ||
                            INVITE_STATUS_BADGES.pending
                          }`}
                        >
                          {inv.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : (
        /* Tab 1: Event Selector + Team Creation + AI Teammate Suggestions */
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs lg:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Select Team-Enabled Event
              </label>
              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/60 px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500"
              >
                {teamEvents.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.title} — Team ({evt.minTeamSize}–{evt.maxTeamSize}{' '}
                    members)
                  </option>
                ))}
              </select>
              {!suggestionsData?.myProfileOptedIn && (
                <p className="mt-2 text-xs text-amber-700">
                  Tip: Opt in on the{' '}
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className="font-bold underline"
                  >
                    Matching Profile
                  </button>{' '}
                  tab so teammates can also discover and invite you.
                </p>
              )}
            </div>

            {/* Create Forming Team or Show Active Forming Team */}
            {myFormingTeamForEvent ? (
              <div className="flex flex-col justify-between rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold tracking-wider text-indigo-700 uppercase">
                      Your Forming Team ({myFormingTeamForEvent.teamCode})
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {myFormingTeamForEvent.teamName} (
                      {myFormingTeamForEvent.memberCount}/
                      {myFormingTeamForEvent.maxTeamSize} members)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('teams')}
                    className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100"
                  >
                    Manage Team
                  </button>
                </div>
                <input
                  type="text"
                  value={inviteMessage}
                  onChange={(e) => setInviteMessage(e.target.value)}
                  placeholder="Optional custom invite message..."
                  className="mt-2.5 w-full rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
                />
              </div>
            ) : (
              <form
                onSubmit={handleCreateTeam}
                className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <p className="text-xs font-bold text-slate-800">
                  Create a Team for {selectedEvent?.title || 'this Event'}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={newTeamName}
                    onChange={(e) => setNewTeamName(e.target.value)}
                    placeholder="Team Name (e.g. ByteForge)"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    value={newTeamTopic}
                    onChange={(e) => setNewTeamTopic(e.target.value)}
                    placeholder="Project Topic (optional)"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!selectedEventId || busyKey === 'create_team'}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  Create Team as Leader
                </button>
              </form>
            )}
          </div>

          {/* Suggested Teammates Grid */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Compatible Opted-In Teammates
                </h2>
                {suggestionsData?.engine && (
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                    {suggestionsData.engine === 'llm'
                      ? 'AI Ranked'
                      : 'Smart Match'}
                  </span>
                )}
              </div>
            </div>

            {loadingSuggestions ? (
              <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-slate-500">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
                Matching compatible teammates...
              </div>
            ) : !suggestionsData?.suggestions?.length ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <Users className="mx-auto mb-2.5 h-9 w-9 text-slate-300" />
                <p className="text-sm font-semibold text-slate-800">
                  No Available Teammates Found Right Now
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Other students must explicitly opt into Matching Profile before appearing here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {suggestionsData.suggestions.map((cand) => (
                  <div
                    key={cand.userId}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-slate-900">
                            {cand.displayName}
                          </h3>
                          <p className="text-xs font-medium text-indigo-700">
                            {cand.preferredRole}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {cand.department}
                            {cand.academicYear ? ` • ${cand.academicYear}` : ''}
                          </p>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                          {cand.score}% Match
                        </span>
                      </div>

                      <div className="rounded-xl bg-indigo-50/60 px-3 py-2 text-xs text-indigo-950">
                        <span className="font-semibold">Why you match:</span>{' '}
                        {cand.explanation}
                      </div>

                      {cand.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {cand.skills.map((s) => (
                            <span
                              key={s}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-indigo-500" />
                          {cand.availability}
                        </span>
                        <span>Prefers team of {cand.preferredTeamSize}</span>
                      </div>
                    </div>

                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        disabled={
                          busyKey === `invite:${cand.userId}` ||
                          !myFormingTeamForEvent?.isLeader
                        }
                        onClick={() => handleInviteTeammate(cand)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {myFormingTeamForEvent?.isLeader
                          ? `Invite to ${myFormingTeamForEvent.teamName}`
                          : 'Create Team First to Invite'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
