import {
  Award,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  History,
  Loader2,
  Medal,
  Settings,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import StatsCard from '../components/StatsCard';
import Toast from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { ACADEMIC_YEAR_OPTIONS, DEPARTMENT_OPTIONS } from '../data/initialData';
import {
  awardSpecialPointsAdmin,
  getAllEvents,
  getLeaderboard,
  getMyPointsHistory,
  updateGamificationConfigAdmin,
  updateLeaderboardPrivacy,
} from '../services/eventService';

const VIEWS = [
  { key: 'overall', label: 'Overall' },
  { key: 'department', label: 'Department' },
  { key: 'year', label: 'Academic Year' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'semester', label: 'Semester' },
];

export default function LeaderboardPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isStudent = user?.role === 'student';

  const [view, setView] = useState('overall');
  const [department, setDepartment] = useState('All');
  const [academicYear, setAcademicYear] = useState('All');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [semester, setSemester] = useState('');
  const [page, setPage] = useState(1);

  const [board, setBoard] = useState({
    entries: [],
    totalCount: 0,
    page: 1,
    totalPages: 1,
    myStanding: null,
    config: {},
  });
  const [myPointsData, setMyPointsData] = useState({
    totalPoints: 0,
    transactions: [],
    privacy: { showName: true, showDepartment: true },
  });
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Admin config & award forms
  const [configForm, setConfigForm] = useState({
    attendancePoints: '10',
    volunteerPoints: '20',
    competitionWinnerPoints: '50',
    challengePoints: '30',
    currentSemester: '2026-S2',
  });
  const [awardForm, setAwardForm] = useState({
    email: '',
    sourceType: 'competition',
    eventId: '',
    points: '',
    reason: '',
  });
  const [busy, setBusy] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [lbRes, ptsRes, evtList] = await Promise.all([
        getLeaderboard({
          view,
          department,
          academicYear,
          month,
          semester: semester || undefined,
          page,
          limit: 15,
        }),
        isStudent ? getMyPointsHistory().catch(() => null) : Promise.resolve(null),
        isAdmin ? getAllEvents().catch(() => []) : Promise.resolve([]),
      ]);
      if (lbRes) {
        setBoard(lbRes);
        if (lbRes.config) {
          setConfigForm({
            attendancePoints: String(lbRes.config.attendancePoints ?? 10),
            volunteerPoints: String(lbRes.config.volunteerPoints ?? 20),
            competitionWinnerPoints: String(
              lbRes.config.competitionWinnerPoints ?? 50
            ),
            challengePoints: String(lbRes.config.challengePoints ?? 30),
            currentSemester: lbRes.config.currentSemester || '2026-S2',
          });
        }
      }
      if (ptsRes) setMyPointsData(ptsRes);
      setEvents(Array.isArray(evtList) ? evtList : []);
    } catch (err) {
      setToast({ type: 'error', title: 'Load Error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [view, department, academicYear, month, semester, page, isStudent, isAdmin]);

  useEffect(() => {
    const id = setTimeout(loadData, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function handleTogglePrivacy(field) {
    const current = myPointsData.privacy || {
      showName: true,
      showDepartment: true,
    };
    const next = { ...current, [field]: !current[field] };
    try {
      const updated = await updateLeaderboardPrivacy(next);
      setMyPointsData((p) => ({ ...p, privacy: updated }));
      await loadData();
      setToast({
        type: 'info',
        title: 'Privacy Updated',
        message: 'Your leaderboard visibility preferences were saved.',
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Error', message: err.message });
    }
  }

  async function handleSaveConfig(e) {
    e.preventDefault();
    if (busy) return;
    setBusy('config');
    try {
      await updateGamificationConfigAdmin({
        attendancePoints: Number(configForm.attendancePoints),
        volunteerPoints: Number(configForm.volunteerPoints),
        competitionWinnerPoints: Number(configForm.competitionWinnerPoints),
        challengePoints: Number(configForm.challengePoints),
        currentSemester: configForm.currentSemester,
      });
      await loadData();
      setToast({
        type: 'success',
        title: 'Point Rules Updated',
        message: 'New engagement point rules saved to MongoDB.',
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Save Failed', message: err.message });
    } finally {
      setBusy('');
    }
  }

  async function handleAwardPoints(e) {
    e.preventDefault();
    if (busy) return;
    setBusy('award');
    try {
      await awardSpecialPointsAdmin({
        email: awardForm.email,
        sourceType: awardForm.sourceType,
        eventId: awardForm.eventId || undefined,
        points: awardForm.points ? Number(awardForm.points) : undefined,
        reason: awardForm.reason,
      });
      setAwardForm({
        email: '',
        sourceType: 'competition',
        eventId: '',
        points: '',
        reason: '',
      });
      await loadData();
      setToast({
        type: 'success',
        title: 'Points Awarded',
        message: 'Student points credited & notification sent.',
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Award Blocked', message: err.message });
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Student Engagement Leaderboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Points are awarded solely for verified attendance, volunteer completion, competition wins, and challenges.
          </p>
        </div>

        {isStudent && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleTogglePrivacy('showName')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {myPointsData.privacy?.showName !== false ? (
                <Eye className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <EyeOff className="h-3.5 w-3.5 text-slate-400" />
              )}
              {myPointsData.privacy?.showName !== false
                ? 'Name Visible'
                : 'Name Hidden'}
            </button>
            <button
              type="button"
              onClick={() => handleTogglePrivacy('showDepartment')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {myPointsData.privacy?.showDepartment !== false
                ? 'Dept Visible'
                : 'Dept Hidden'}
            </button>
          </div>
        )}
      </div>

      {isStudent && board.myStanding && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatsCard
            title="Your Current Rank"
            value={`#${board.myStanding.rank}`}
            subtitle={`In ${view} view (${board.totalCount} students)`}
            icon={Trophy}
            variant="amber"
          />
          <StatsCard
            title="Total Verified Points"
            value={myPointsData.totalPoints}
            subtitle={`${myPointsData.transactions?.length || 0} transaction(s)`}
            icon={Flame}
            variant="indigo"
          />
          <StatsCard
            title="Achievement Badges"
            value={board.myStanding.badges?.length || 0}
            subtitle="Unlocked engagement milestones"
            icon={Award}
            variant="emerald"
          />
        </div>
      )}

      {/* View Switcher & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              onClick={() => {
                setView(v.key);
                setPage(1);
              }}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                view === v.key
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {view === 'department' && (
            <select
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold"
            >
              <option value="All">All Departments</option>
              {DEPARTMENT_OPTIONS.filter((d) => d !== 'Other').map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}
          {view === 'year' && (
            <select
              value={academicYear}
              onChange={(e) => {
                setAcademicYear(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold"
            >
              <option value="All">All Academic Years</option>
              {ACADEMIC_YEAR_OPTIONS.filter((y) => y !== 'Other').map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}
          {view === 'monthly' && (
            <input
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold"
            />
          )}
          {view === 'semester' && (
            <input
              type="text"
              value={semester}
              placeholder={board.config?.currentSemester || '2026-S2'}
              onChange={(e) => {
                setSemester(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold"
            />
          )}
        </div>
      </div>

      {/* Rankings Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3.5">Rank</th>
                <th className="px-4 py-3.5">Student</th>
                <th className="px-4 py-3.5">Department</th>
                <th className="px-4 py-3.5">Achievement Badges</th>
                <th className="px-4 py-3.5 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                    <Loader2 className="mr-2 inline h-4 w-4 animate-spin text-indigo-600" />
                    Loading rankings...
                  </td>
                </tr>
              ) : board.entries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    No student standings available for this filter.
                  </td>
                </tr>
              ) : (
                board.entries.map((entry) => (
                  <tr
                    key={entry.userId}
                    className={
                      entry.isCurrentUser
                        ? 'bg-indigo-50/60 font-semibold'
                        : 'hover:bg-slate-50/80'
                    }
                  >
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full font-bold ${
                          entry.rank === 1
                            ? 'bg-amber-100 text-amber-800'
                            : entry.rank === 2
                              ? 'bg-slate-200 text-slate-800'
                              : entry.rank === 3
                                ? 'bg-orange-100 text-orange-800'
                                : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {entry.rank <= 3 ? (
                          <Medal className="h-3.5 w-3.5" />
                        ) : (
                          `#${entry.rank}`
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-semibold text-slate-900">
                        {entry.displayName}
                      </span>
                      {entry.isCurrentUser && (
                        <span className="ml-2 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          You
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {entry.department}
                      {entry.academicYear ? ` • ${entry.academicYear}` : ''}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {entry.badges?.length > 0 ? (
                          entry.badges.map((b) => (
                            <span
                              key={b.id}
                              className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700"
                            >
                              <Sparkles className="h-2.5 w-2.5" />
                              {b.name}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-indigo-700">
                      {entry.totalPoints} pts
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {board.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span>
              Page {board.page} of {board.totalPages} ({board.totalCount} students)
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold disabled:opacity-45"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= board.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold disabled:opacity-45"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Student Point Transaction History */}
      {isStudent && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
            <History className="h-4 w-4 text-indigo-600" />
            Points Transaction History
          </h2>
          {myPointsData.transactions?.length === 0 ? (
            <p className="text-xs text-slate-500">
              No points earned yet. Attend verified events or complete volunteer shifts to earn points!
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {myPointsData.transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{tx.reason}</p>
                    <p className="text-[11px] text-slate-500 capitalize">
                      {tx.sourceType} • {tx.monthKey} •{' '}
                      {new Date(tx.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700">
                    +{tx.points} pts
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Admin Config & Competition / Challenge Awards */}
      {isAdmin && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleSaveConfig}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Settings className="h-4 w-4 text-indigo-600" />
              Configure Engagement Point Values
            </h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">
                  Attend Verified Event
                </span>
                <input
                  type="number"
                  min="0"
                  value={configForm.attendancePoints}
                  onChange={(e) =>
                    setConfigForm((p) => ({
                      ...p,
                      attendancePoints: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">
                  Verified Volunteer Duty
                </span>
                <input
                  type="number"
                  min="0"
                  value={configForm.volunteerPoints}
                  onChange={(e) =>
                    setConfigForm((p) => ({
                      ...p,
                      volunteerPoints: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">
                  Default Competition Win
                </span>
                <input
                  type="number"
                  min="0"
                  value={configForm.competitionWinnerPoints}
                  onChange={(e) =>
                    setConfigForm((p) => ({
                      ...p,
                      competitionWinnerPoints: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">
                  Default Challenge Complete
                </span>
                <input
                  type="number"
                  min="0"
                  value={configForm.challengePoints}
                  onChange={(e) =>
                    setConfigForm((p) => ({
                      ...p,
                      challengePoints: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="col-span-2 space-y-1">
                <span className="font-semibold text-slate-600">
                  Active Semester Key
                </span>
                <input
                  value={configForm.currentSemester}
                  onChange={(e) =>
                    setConfigForm((p) => ({
                      ...p,
                      currentSemester: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={busy === 'config'}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              Save Point Rules
            </button>
          </form>

          <form
            onSubmit={handleAwardPoints}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Trophy className="h-4 w-4 text-amber-500" />
              Award Competition / Challenge Points
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                type="email"
                placeholder="Student Email *"
                value={awardForm.email}
                onChange={(e) =>
                  setAwardForm((p) => ({ ...p, email: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              />
              <select
                value={awardForm.sourceType}
                onChange={(e) =>
                  setAwardForm((p) => ({ ...p, sourceType: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="competition">Competition Winner</option>
                <option value="challenge">Challenge Completed</option>
                <option value="manual">Manual Bonus</option>
              </select>
              <input
                type="number"
                min="1"
                placeholder="Points (optional default)"
                value={awardForm.points}
                onChange={(e) =>
                  setAwardForm((p) => ({ ...p, points: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={awardForm.eventId}
                onChange={(e) =>
                  setAwardForm((p) => ({ ...p, eventId: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              >
                <option value="">Optional: Link to Event</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Achievement reason *"
                value={awardForm.reason}
                onChange={(e) =>
                  setAwardForm((p) => ({ ...p, reason: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              />
            </div>
            <button
              type="submit"
              disabled={busy === 'award'}
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
            >
              Award Points
            </button>
          </form>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
