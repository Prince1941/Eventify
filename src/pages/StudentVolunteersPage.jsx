import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  HeartHandshake,
  Loader2,
  MapPin,
  Send,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Toast from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  applyForVolunteerRole,
  getMyVolunteerApplications,
  getVolunteerOpportunities,
  respondVolunteerShiftAssignment,
} from '../services/eventService';

const STATUS_BADGE = {
  pending: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  approved: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  rejected: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  assigned: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  accepted: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  declined: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
  completed: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300',
};

export default function StudentVolunteersPage() {
  const { user } = useAuth();
  const [opportunities, setOpportunities] = useState([]);
  const [myApps, setMyApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [applyModal, setApplyModal] = useState(null);
  const [skillsText, setSkillsText] = useState(() =>
    Array.isArray(user?.skills) ? user.skills.join(', ') : ''
  );
  const [experience, setExperience] = useState('');
  const [preferredShift, setPreferredShift] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [opps, apps] = await Promise.all([
        getVolunteerOpportunities(),
        getMyVolunteerApplications(),
      ]);
      setOpportunities(Array.isArray(opps) ? opps : []);
      setMyApps(Array.isArray(apps) ? apps : []);
    } catch (err) {
      setToast({ type: 'error', title: 'Load Error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(loadData, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function handleApplySubmit(e) {
    e.preventDefault();
    if (!applyModal || submitting) return;
    setSubmitting(true);
    try {
      await applyForVolunteerRole(applyModal.id, {
        skills: skillsText,
        experience,
        preferredShift,
      });
      setApplyModal(null);
      setExperience('');
      await loadData();
      setToast({
        type: 'success',
        title: 'Application Submitted',
        message: `Applied for "${applyModal.roleName}".`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Application Failed',
        message: err.message,
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRespondShift(appId, decision) {
    try {
      await respondVolunteerShiftAssignment(appId, decision);
      await loadData();
      setToast({
        type: decision === 'accept' ? 'success' : 'info',
        title: `Assignment ${decision === 'accept' ? 'Accepted' : 'Declined'}`,
        message: 'Your response has been recorded.',
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Error', message: err.message });
    }
  }

  return (
    <div className="animate-page-enter space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Campus Event Volunteering
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Apply for volunteer roles, manage shift assignments, log verified hours, and earn volunteer certificates &amp; leaderboard points.
        </p>
      </div>

      {/* My Applications & Shift Assignments */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">
          My Volunteer Applications &amp; Shifts ({myApps.length})
        </h2>
        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
            Loading volunteer data...
          </div>
        ) : myApps.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            You haven&apos;t applied to any volunteer roles yet. Browse open opportunities below!
          </div>
        ) : (
          <div className="space-y-3">
            {myApps.map((app) => (
              <div
                key={app.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold">
                      {app.applicationCode}
                    </code>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[app.status] || STATUS_BADGE.pending}`}
                    >
                      {app.status}
                    </span>
                    {app.completionVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified ({app.hoursWorked} hrs)
                      </span>
                    )}
                  </div>
                  <p className="text-base font-bold text-slate-900">
                    {app.opportunity?.roleName || 'Volunteer Role'} —{' '}
                    {app.event?.title || 'Event'}
                  </p>
                  {app.assignedShiftName && (
                    <p className="text-xs font-semibold text-indigo-700">
                      Assigned Shift: {app.assignedShiftName} (
                      {app.assignedShiftDate} • {app.assignedShiftTime})
                    </p>
                  )}
                  {app.certificateId?.certificateCode && (
                    <Link
                      to="/student/certificates"
                      className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
                    >
                      <Award className="h-3.5 w-3.5" />
                      Certificate Issued: {app.certificateId.certificateCode} →
                    </Link>
                  )}
                </div>

                {app.status === 'assigned' && (
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => handleRespondShift(app.id, 'accept')}
                      className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Accept Assignment
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespondShift(app.id, 'decline')}
                      className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Decline
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Open Opportunities */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <HeartHandshake className="h-5 w-5 text-indigo-600" />
          Open Volunteer Opportunities
        </h2>
        {opportunities.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No open volunteer roles at the moment.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {opportunities.map((opp) => (
              <div
                key={opp.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                        {opp.roleName}
                      </span>
                      <h3 className="mt-1.5 text-base font-bold text-slate-900">
                        {opp.title}
                      </h3>
                      <p className="text-xs font-semibold text-slate-600">
                        {opp.event?.title}
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      {opp.remainingPositions} / {opp.positionsTotal} open
                    </span>
                  </div>

                  {opp.description && (
                    <p className="text-xs text-slate-600">{opp.description}</p>
                  )}

                  {opp.responsibilities?.length > 0 && (
                    <div className="text-xs text-slate-600">
                      <strong>Responsibilities:</strong>{' '}
                      {opp.responsibilities.join(' • ')}
                    </div>
                  )}

                  {opp.requiredSkills?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {opp.requiredSkills.map((sk) => (
                        <span
                          key={sk}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                      Deadline: {opp.applicationDeadline || opp.event?.date}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                      {opp.event?.venue}
                    </span>
                    {opp.shifts?.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-indigo-500" />
                        {opp.shifts.length} shift(s)
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  {opp.myApplication ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 capitalize">
                      <Users className="h-3.5 w-3.5" />
                      Applied ({opp.myApplication.status})
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setPreferredShift(opp.shifts?.[0]?.shiftName || '');
                        setApplyModal(opp);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Apply as Volunteer
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {applyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleApplySubmit}
            className="animate-modal-enter w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Apply: {applyModal.roleName}
              </h2>
              <button
                type="button"
                onClick={() => setApplyModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                placeholder="Your relevant skills (comma separated)"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              {applyModal.shifts?.length > 0 && (
                <select
                  value={preferredShift}
                  onChange={(e) => setPreferredShift(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {applyModal.shifts.map((sh) => (
                    <option key={sh.shiftName} value={sh.shiftName}>
                      {sh.shiftName} ({sh.date} • {sh.startTime}–{sh.endTime})
                    </option>
                  ))}
                </select>
              )}
              <textarea
                rows={3}
                placeholder="Prior volunteering / event organization experience"
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApplyModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Application'}
              </button>
            </div>
          </form>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
