import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Loader2,
  LogIn,
  LogOut,
  PlusCircle,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import StatsCard from '../components/StatsCard';
import Toast from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  assignVolunteerShiftAdmin,
  checkInVolunteerRoster,
  checkOutVolunteerRoster,
  correctVolunteerRecordAdmin,
  createVolunteerOpportunityAdmin,
  downloadVolunteersCsvBlob,
  getAdminVolunteerApplications,
  getAllEvents,
  getVolunteerOpportunities,
  issueVolunteerCertificateAdmin,
  reviewVolunteerApplicationAdmin,
  verifyVolunteerCompletionRoster,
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

export default function AdminVolunteersPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState('roster');
  const [events, setEvents] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [rosterData, setRosterData] = useState({
    applications: [],
    totalCount: 0,
    page: 1,
    totalPages: 1,
  });
  const [eventFilter, setEventFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [createOppOpen, setCreateOppOpen] = useState(false);
  const [oppForm, setOppForm] = useState({
    eventId: '',
    title: '',
    roleName: '',
    description: '',
    responsibilities: '',
    requiredSkills: '',
    positionsTotal: '5',
    shiftName: 'Morning Shift',
    shiftStart: '09:00 AM',
    shiftEnd: '01:00 PM',
    applicationDeadline: '',
  });

  const [assignModal, setAssignModal] = useState(null);
  const [assignForm, setAssignForm] = useState({
    shiftName: '',
    shiftDate: '',
    shiftTime: '',
  });

  const [correctModal, setCorrectModal] = useState(null);
  const [correctHours, setCorrectHours] = useState('');
  const [correctReason, setCorrectReason] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [evtList, opps, appRes] = await Promise.all([
        getAllEvents().catch(() => []),
        getVolunteerOpportunities({ eventId: eventFilter }),
        getAdminVolunteerApplications({ eventId: eventFilter, limit: 50 }),
      ]);
      setEvents(Array.isArray(evtList) ? evtList : []);
      setOpportunities(Array.isArray(opps) ? opps : []);
      if (appRes) setRosterData(appRes);
    } catch (err) {
      setToast({ type: 'error', title: 'Load Error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [eventFilter]);

  useEffect(() => {
    const id = setTimeout(loadData, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function handleCreateOpp(e) {
    e.preventDefault();
    try {
      const evt = events.find((ev) => ev.id === oppForm.eventId);
      await createVolunteerOpportunityAdmin({
        eventId: oppForm.eventId,
        title: oppForm.title,
        roleName: oppForm.roleName,
        description: oppForm.description,
        responsibilities: oppForm.responsibilities,
        requiredSkills: oppForm.requiredSkills,
        positionsTotal: Number(oppForm.positionsTotal),
        applicationDeadline: oppForm.applicationDeadline || evt?.date || '',
        shifts: oppForm.shiftName
          ? [
              {
                shiftName: oppForm.shiftName,
                date: evt?.date || new Date().toISOString().slice(0, 10),
                startTime: oppForm.shiftStart,
                endTime: oppForm.shiftEnd,
                capacity: Number(oppForm.positionsTotal),
              },
            ]
          : [],
      });
      setCreateOppOpen(false);
      await loadData();
      setToast({
        type: 'success',
        title: 'Opportunity Published',
        message: `"${oppForm.roleName}" is open for student applications.`,
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Error', message: err.message });
    }
  }

  async function handleAction(fn, successTitle, successMsg) {
    try {
      await fn();
      await loadData();
      setToast({ type: 'success', title: successTitle, message: successMsg });
    } catch (err) {
      setToast({ type: 'error', title: 'Action Failed', message: err.message });
    }
  }

  const completedCount = (rosterData.applications || []).filter(
    (a) => a.completionVerified
  ).length;

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Volunteer Management &amp; Attendance
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage roles, shift assignments, volunteer check-in/out hours, verified completions, and certificates.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => downloadVolunteersCsvBlob({ eventId: eventFilter })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setOppForm((p) => ({
                  ...p,
                  eventId: events[0]?.id || '',
                }));
                setCreateOppOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <PlusCircle className="h-4 w-4" />
              New Volunteer Role
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          title="Volunteer Opportunities"
          value={opportunities.length}
          subtitle="Active & historical roles"
          icon={ClipboardCheck}
          variant="indigo"
        />
        <StatsCard
          title="Total Applicants"
          value={rosterData.totalCount || 0}
          subtitle="In filtered event view"
          icon={Users}
          variant="amber"
        />
        <StatsCard
          title="Verified Completions"
          value={completedCount}
          subtitle="Eligible for certificates & points"
          icon={ShieldCheck}
          variant="emerald"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('roster')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === 'roster'
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            Volunteer Roster &amp; Attendance
          </button>
          <button
            type="button"
            onClick={() => setTab('roles')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === 'roles'
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            Roles &amp; Positions ({opportunities.length})
          </button>
        </div>

        <select
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="All">All Permitted Events</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading volunteers...
        </div>
      ) : tab === 'roles' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {opportunities.map((opp) => (
            <div
              key={opp.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                    {opp.roleName}
                  </span>
                  <h3 className="mt-1.5 text-base font-bold text-slate-900">
                    {opp.title}
                  </h3>
                  <p className="text-xs text-slate-500">{opp.event?.title}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize">
                  {opp.status}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-600">
                Filled: {opp.filledPositions} / {opp.positionsTotal} positions •
                Deadline: {opp.applicationDeadline || 'N/A'}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Applicant</th>
                  <th className="px-4 py-3">Role &amp; Event</th>
                  <th className="px-4 py-3">Shift &amp; Hours</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(rosterData.applications || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                      No volunteer applications found.
                    </td>
                  </tr>
                ) : (
                  rosterData.applications.map((app) => (
                    <tr key={app.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {app.applicantName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {app.applicationCode} • {app.applicantEmail}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">
                          {app.opportunity?.roleName || 'Volunteer'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {app.event?.title}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-700">
                          {app.assignedShiftName || 'Unassigned'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Hours: <strong>{app.hoursWorked || 0}</strong>
                          {app.checkInAt ? ' (Checked In)' : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[app.status] || STATUS_BADGE.pending}`}
                        >
                          {app.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          {isAdmin && app.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleAction(
                                    () =>
                                      reviewVolunteerApplicationAdmin(
                                        app.id,
                                        'approved'
                                      ),
                                    'Approved',
                                    'Volunteer approved.'
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleAction(
                                    () =>
                                      reviewVolunteerApplicationAdmin(
                                        app.id,
                                        'rejected'
                                      ),
                                    'Rejected',
                                    'Application rejected.'
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700"
                              >
                                <XCircle className="h-3 w-3" />
                                Reject
                              </button>
                            </>
                          )}
                          {isAdmin &&
                            ['approved', 'assigned', 'accepted', 'declined'].includes(
                              app.status
                            ) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAssignModal(app);
                                  setAssignForm({
                                    shiftName:
                                      app.assignedShiftName ||
                                      app.opportunity?.shifts?.[0]?.shiftName ||
                                      'Main Shift',
                                    shiftDate:
                                      app.assignedShiftDate ||
                                      app.event?.date ||
                                      '',
                                    shiftTime:
                                      app.assignedShiftTime ||
                                      app.event?.time ||
                                      '09:00 AM',
                                  });
                                }}
                                className="rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700"
                              >
                                Shift
                              </button>
                            )}
                          {['approved', 'assigned', 'accepted'].includes(
                            app.status
                          ) &&
                            !app.checkInAt && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleAction(
                                    () => checkInVolunteerRoster(app.id),
                                    'Checked In',
                                    'Volunteer checked in.'
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
                              >
                                <LogIn className="h-3 w-3" />
                                In
                              </button>
                            )}
                          {app.checkInAt && !app.checkOutAt && (
                            <button
                              type="button"
                              onClick={() =>
                                handleAction(
                                  () => checkOutVolunteerRoster(app.id),
                                  'Checked Out',
                                  'Hours recorded.'
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
                            >
                              <LogOut className="h-3 w-3" />
                              Out
                            </button>
                          )}
                          {app.checkInAt && !app.completionVerified && (
                            <button
                              type="button"
                              onClick={() =>
                                handleAction(
                                  () => verifyVolunteerCompletionRoster(app.id),
                                  'Verified',
                                  'Duty verified & leaderboard points awarded.'
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2 py-1 text-[11px] font-semibold text-white"
                            >
                              <ShieldCheck className="h-3 w-3" />
                              Verify
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                setCorrectModal(app);
                                setCorrectHours(String(app.hoursWorked || 0));
                                setCorrectReason('');
                              }}
                              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600"
                            >
                              Audit Fix
                            </button>
                          )}
                          {isAdmin &&
                            app.completionVerified &&
                            !app.certificateId && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleAction(
                                    () => issueVolunteerCertificateAdmin(app.id),
                                    'Certificate Issued',
                                    'Volunteer PDF certificate created.'
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white"
                              >
                                <Award className="h-3 w-3" />
                                Cert
                              </button>
                            )}
                          {app.certificateId?.certificateCode && (
                            <span className="rounded bg-emerald-50 px-2 py-1 font-mono text-[10px] font-bold text-emerald-700">
                              {app.certificateId.certificateCode}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Opportunity Modal */}
      {createOppOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateOpp}
            className="animate-modal-enter w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Create Volunteer Opportunity
              </h2>
              <button
                type="button"
                onClick={() => setCreateOppOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                required
                value={oppForm.eventId}
                onChange={(e) =>
                  setOppForm((p) => ({ ...p, eventId: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              >
                <option value="">Select Event *</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.date})
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Opportunity Title *"
                value={oppForm.title}
                onChange={(e) =>
                  setOppForm((p) => ({ ...p, title: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Role Name (e.g. Stage Lead) *"
                value={oppForm.roleName}
                onChange={(e) =>
                  setOppForm((p) => ({ ...p, roleName: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="number"
                min="1"
                placeholder="Positions Total *"
                value={oppForm.positionsTotal}
                onChange={(e) =>
                  setOppForm((p) => ({ ...p, positionsTotal: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={oppForm.applicationDeadline}
                onChange={(e) =>
                  setOppForm((p) => ({
                    ...p,
                    applicationDeadline: e.target.value,
                  }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Responsibilities (comma separated)"
                value={oppForm.responsibilities}
                onChange={(e) =>
                  setOppForm((p) => ({
                    ...p,
                    responsibilities: e.target.value,
                  }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              />
              <input
                placeholder="Required Skills (comma separated)"
                value={oppForm.requiredSkills}
                onChange={(e) =>
                  setOppForm((p) => ({ ...p, requiredSkills: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              />
              <input
                placeholder="Default Shift Name"
                value={oppForm.shiftName}
                onChange={(e) =>
                  setOppForm((p) => ({ ...p, shiftName: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOppOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Publish Role
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assign Shift Modal */}
      {assignModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await handleAction(
                () => assignVolunteerShiftAdmin(assignModal.id, assignForm),
                'Shift Assigned',
                `Assigned ${assignModal.applicantName} to ${assignForm.shiftName}.`
              );
              setAssignModal(null);
            }}
            className="animate-modal-enter w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-slate-900">
              Assign Shift — {assignModal.applicantName}
            </h2>
            <div className="mt-4 space-y-3">
              <input
                required
                placeholder="Shift Name *"
                value={assignForm.shiftName}
                onChange={(e) =>
                  setAssignForm((p) => ({ ...p, shiftName: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="date"
                value={assignForm.shiftDate}
                onChange={(e) =>
                  setAssignForm((p) => ({ ...p, shiftDate: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Time Window (e.g. 09:00 AM - 01:00 PM)"
                value={assignForm.shiftTime}
                onChange={(e) =>
                  setAssignForm((p) => ({ ...p, shiftTime: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssignModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Assign Shift
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manual Audit Correction Modal */}
      {correctModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await handleAction(
                () =>
                  correctVolunteerRecordAdmin(correctModal.id, {
                    hoursWorked: Number(correctHours),
                    reason: correctReason,
                  }),
                'Audit Correction Saved',
                'Manual hours update logged.'
              );
              setCorrectModal(null);
            }}
            className="animate-modal-enter w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-slate-900">
              Audit Volunteer Hours — {correctModal.applicantName}
            </h2>
            <div className="mt-4 space-y-3">
              <input
                required
                type="number"
                step="0.25"
                min="0"
                placeholder="Verified Hours Worked *"
                value={correctHours}
                onChange={(e) => setCorrectHours(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                required
                minLength={3}
                rows={3}
                placeholder="Audit reason *"
                value={correctReason}
                onChange={(e) => setCorrectReason(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCorrectModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Log Correction
              </button>
            </div>
          </form>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
