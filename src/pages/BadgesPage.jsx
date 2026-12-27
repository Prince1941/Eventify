import {
  Award,
  CheckCircle2,
  Loader2,
  Lock,
  PlusCircle,
  Power,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import AnimatedBadgeEmblem from '../components/AnimatedBadgeEmblem';
import Toast from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  createBadgeAdmin,
  getAdminBadges,
  getMyBadgesOverview,
  manuallyAwardBadgeAdmin,
  updateBadgeAdmin,
} from '../services/eventService';

export default function BadgesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const shouldReduceMotion = useReducedMotion();

  const [studentData, setStudentData] = useState({
    earned: [],
    locked: [],
    metrics: {},
  });
  const [adminBadges, setAdminBadges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [badgeForm, setBadgeForm] = useState({
    name: '',
    description: '',
    category: 'special',
    criteriaType: 'events_attended',
    threshold: '5',
    requirementText: '',
  });
  const [awardModal, setAwardModal] = useState(null);
  const [awardEmail, setAwardEmail] = useState('');
  const [awardReason, setAwardReason] = useState('');
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (isAdmin) {
        const list = await getAdminBadges();
        setAdminBadges(list);
      } else {
        const data = await getMyBadgesOverview();
        setStudentData(data);
      }
    } catch (err) {
      setToast({ type: 'error', title: 'Load Error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    const id = setTimeout(loadData, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function handleCreateBadge(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await createBadgeAdmin({
        ...badgeForm,
        threshold: Number(badgeForm.threshold),
      });
      setCreateOpen(false);
      setBadgeForm({
        name: '',
        description: '',
        category: 'special',
        criteriaType: 'events_attended',
        threshold: '5',
        requirementText: '',
      });
      await loadData();
      setToast({
        type: 'success',
        title: 'Badge Created',
        message: 'New achievement badge is now configured.',
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Create Failed', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(badge) {
    try {
      await updateBadgeAdmin(badge.id, { isActive: !badge.isActive });
      await loadData();
      setToast({
        type: 'info',
        title: badge.isActive ? 'Badge Deactivated' : 'Badge Activated',
        message: `"${badge.name}" updated.`,
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Error', message: err.message });
    }
  }

  async function handleManualAward(e) {
    e.preventDefault();
    if (!awardModal || busy) return;
    setBusy(true);
    try {
      await manuallyAwardBadgeAdmin(awardModal.id, {
        email: awardEmail,
        reason: awardReason,
      });
      setAwardModal(null);
      setAwardEmail('');
      setAwardReason('');
      await loadData();
      setToast({
        type: 'success',
        title: 'Badge Awarded',
        message: `Awarded "${awardModal.name}" and notified the student.`,
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Award Blocked', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Achievement Badges
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isAdmin
              ? 'Create, activate/deactivate, configure automatic milestones, and manually award badges.'
              : 'Track earned milestones, locked badges, and exact unlock requirements.'}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <PlusCircle className="h-4 w-4" />
            Create Badge
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading achievement badges...
        </div>
      ) : isAdmin ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {adminBadges.map((b) => (
            <div
              key={b.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Award className="h-5 w-5" />
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      b.isActive
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {b.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <h2 className="text-base font-bold text-slate-900">{b.name}</h2>
                <p className="text-xs text-slate-600">{b.description}</p>
                <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-600">
                  Rule: {b.criteriaType} ≥ {b.threshold} ({b.awardedCount || 0}{' '}
                  earned)
                </p>
              </div>
              <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => handleToggleActive(b)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Power className="h-3.5 w-3.5" />
                  {b.isActive ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  type="button"
                  disabled={!b.isActive}
                  onClick={() => setAwardModal(b)}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-45"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  Award Student
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-slate-900">
              <Sparkles className="h-5 w-5 text-emerald-600" />
              Earned Badges ({studentData.earned.length})
            </h2>
            {studentData.earned.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No badges unlocked yet. Attend verified events or volunteer to earn your first badge!
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {studentData.earned.map((b, idx) => (
                  <motion.div
                    key={b.id}
                    initial={
                      shouldReduceMotion
                        ? { opacity: 1, y: 0 }
                        : { opacity: 0, y: 12 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: idx * 0.05 }}
                    className="group rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-1 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between">
                      <AnimatedBadgeEmblem category={b.category} unlocked />
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Unlocked
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-slate-900">
                      {b.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">{b.description}</p>
                    <p className="mt-3 text-[11px] font-medium text-emerald-700">
                      {b.reason} •{' '}
                      {b.awardedAt
                        ? new Date(b.awardedAt).toLocaleDateString()
                        : ''}
                    </p>
                  </motion.div>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-slate-900">
              <Lock className="h-5 w-5 text-slate-500" />
              Locked Badges ({studentData.locked.length})
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {studentData.locked.map((b, idx) => (
                <motion.div
                  key={b.id}
                  initial={
                    shouldReduceMotion
                      ? { opacity: 1, y: 0 }
                      : { opacity: 0, y: 10 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, delay: idx * 0.04 }}
                  className="group rounded-2xl border border-slate-200 bg-slate-50/70 p-5 transition duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-sm"
                >
                  <div className="flex items-start justify-between">
                    <AnimatedBadgeEmblem
                      category={b.category}
                      unlocked={false}
                    />
                    <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 capitalize">
                      {b.category}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-bold text-slate-800">
                    {b.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">{b.description}</p>
                  <p className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700">
                    Requirement: {b.requirementText || b.description}
                    {b.criteriaType !== 'manual'
                      ? ` (${Math.min(b.currentProgress || 0, b.threshold)}/${b.threshold})`
                      : ' (Admin Award)'}
                  </p>
                </motion.div>
              ))}
            </div>
          </section>
        </div>
      )}

      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateBadge}
            className="animate-modal-enter w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Create Achievement Badge
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                required
                placeholder="Badge Name *"
                value={badgeForm.name}
                onChange={(e) =>
                  setBadgeForm((p) => ({ ...p, name: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                required
                rows={2}
                placeholder="Badge Description *"
                value={badgeForm.description}
                onChange={(e) =>
                  setBadgeForm((p) => ({ ...p, description: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={badgeForm.criteriaType}
                  onChange={(e) =>
                    setBadgeForm((p) => ({ ...p, criteriaType: e.target.value }))
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  <option value="events_attended">Events Attended</option>
                  <option value="volunteer_completed">Volunteer Duties</option>
                  <option value="team_events_attended">Team Events</option>
                  <option value="total_points">Total Points</option>
                  <option value="competition_wins">Competition Wins</option>
                  <option value="manual">Manual Award Only</option>
                </select>
                <input
                  type="number"
                  min="1"
                  value={badgeForm.threshold}
                  onChange={(e) =>
                    setBadgeForm((p) => ({ ...p, threshold: e.target.value }))
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <input
                placeholder="Requirement label shown to students"
                value={badgeForm.requirementText}
                onChange={(e) =>
                  setBadgeForm((p) => ({
                    ...p,
                    requirementText: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Save Badge
              </button>
            </div>
          </form>
        </div>
      )}

      {awardModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleManualAward}
            className="animate-modal-enter w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-slate-900">
              Manually Award &ldquo;{awardModal.name}&rdquo;
            </h2>
            <div className="mt-4 space-y-3">
              <input
                required
                type="email"
                placeholder="Student Email *"
                value={awardEmail}
                onChange={(e) => setAwardEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                required
                minLength={3}
                rows={3}
                placeholder="Reason for awarding badge *"
                value={awardReason}
                onChange={(e) => setAwardReason(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAwardModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Award Badge
              </button>
            </div>
          </form>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
