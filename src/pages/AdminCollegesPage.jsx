import {
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  GitMerge,
  Loader2,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import StatsCard from '../components/StatsCard';
import Toast from '../components/Toast';
import {
  adminApproveCollegeSubmission,
  adminCreateCollege,
  adminGetCollegeAnalytics,
  adminListColleges,
  adminListCollegeSubmissions,
  adminMergeCollegeSubmission,
  adminRejectCollegeSubmission,
  adminUpdateCollege,
  getIndianStates,
} from '../services/collegeService';

const STATUS_BADGES = {
  pending: 'bg-amber-50 text-amber-800 ring-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  rejected: 'bg-red-50 text-red-700 ring-red-200',
  merged: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
};

export default function AdminCollegesPage() {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const highlightedSubmissionId = searchParams.get('submissionId') || '';
  const [activeTab, setActiveTab] = useState(
    initialTab && ['pending', 'approved', 'analytics'].includes(initialTab)
      ? initialTab
      : 'pending'
  );
  const [states, setStates] = useState([]);
  const [toast, setToast] = useState(null);

  // Pending submissions state
  const [submissions, setSubmissions] = useState([]);
  const [subPagination, setSubPagination] = useState({
    page: 1,
    total: 0,
    totalPages: 1,
  });
  const [subStatusFilter, setSubStatusFilter] = useState('pending');
  const [subQuery, setSubQuery] = useState('');
  const [subLoading, setSubLoading] = useState(true);

  // Approved directory state
  const [colleges, setColleges] = useState([]);
  const [colPagination, setColPagination] = useState({
    page: 1,
    total: 0,
    totalPages: 1,
  });
  const [colQuery, setColQuery] = useState('');
  const [colStateFilter, setColStateFilter] = useState('');
  const [colStatusFilter, setColStatusFilter] = useState('all');
  const [colLoading, setColLoading] = useState(true);

  // Analytics & audit state
  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);

  // Modals
  const [rejectModalSub, setRejectModalSub] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [mergeModalSub, setMergeModalSub] = useState(null);
  const [mergeSearch, setMergeSearch] = useState('');
  const [mergeCandidates, setMergeCandidates] = useState([]);
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [mergeSearching, setMergeSearching] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const [collegeFormModal, setCollegeFormModal] = useState(null); // { mode: 'create'|'edit', college }
  const [collegeForm, setCollegeForm] = useState({
    name: '',
    state: '',
    city: '',
    category: 'colleges',
    management: '',
    website: '',
  });

  useEffect(() => {
    getIndianStates()
      .then((list) => setStates(list))
      .catch(() => {});
  }, []);

  const loadSubmissions = useCallback(
    async (page = 1) => {
      setSubLoading(true);
      try {
        const res = await adminListCollegeSubmissions({
          status: subStatusFilter,
          q: subQuery.trim(),
          page,
          limit: 20,
        });
        setSubmissions(res.items || []);
        setSubPagination(res.pagination || { page: 1, total: 0, totalPages: 1 });
      } catch (err) {
        setToast({
          type: 'error',
          title: 'Failed to load submissions',
          message: err.message,
        });
      } finally {
        setSubLoading(false);
      }
    },
    [subStatusFilter, subQuery]
  );

  const loadColleges = useCallback(
    async (page = 1) => {
      setColLoading(true);
      try {
        const res = await adminListColleges({
          q: colQuery.trim(),
          state: colStateFilter,
          status: colStatusFilter,
          page,
          limit: 25,
        });
        setColleges(res.items || []);
        setColPagination(res.pagination || { page: 1, total: 0, totalPages: 1 });
      } catch (err) {
        setToast({
          type: 'error',
          title: 'Failed to load colleges',
          message: err.message,
        });
      } finally {
        setColLoading(false);
      }
    },
    [colQuery, colStateFilter, colStatusFilter]
  );

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    try {
      const data = await adminGetCollegeAnalytics();
      setAnalytics(data);
    } catch {
      // Keep UI functional
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => loadSubmissions(1), 200);
    return () => clearTimeout(t);
  }, [loadSubmissions]);

  useEffect(() => {
    const t = setTimeout(() => loadColleges(1), 220);
    return () => clearTimeout(t);
  }, [loadColleges]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  // Search approved candidates for merging
  useEffect(() => {
    if (!mergeModalSub) return undefined;
    let cancelled = false;
    setMergeSearching(true);
    const t = setTimeout(() => {
      adminListColleges({
        state: mergeModalSub.state,
        q: mergeSearch.trim(),
        status: 'active',
        limit: 20,
      })
        .then((res) => {
          if (!cancelled) {
            setMergeCandidates(res.items || []);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setMergeSearching(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [mergeModalSub, mergeSearch]);

  async function refreshAll() {
    await Promise.all([
      loadSubmissions(subPagination.page),
      loadColleges(colPagination.page),
      loadAnalytics(),
    ]);
  }

  async function handleApproveSubmission(sub) {
    setActionBusy(true);
    try {
      const res = await adminApproveCollegeSubmission(sub.id);
      setToast({
        type: 'success',
        title: 'College Approved',
        message: `"${res.college?.name || sub.submittedName}" verified and linked to associated students.`,
      });
      await refreshAll();
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Approval Failed',
        message: err.message,
      });
    } finally {
      setActionBusy(false);
    }
  }

  async function handleConfirmReject(e) {
    e.preventDefault();
    if (!rejectModalSub) return;
    if (rejectReason.trim().length < 5) {
      setToast({
        type: 'error',
        title: 'Reason Required',
        message: 'Enter a rejection reason (at least 5 characters).',
      });
      return;
    }

    setActionBusy(true);
    try {
      await adminRejectCollegeSubmission(rejectModalSub.id, rejectReason.trim());
      setToast({
        type: 'info',
        title: 'Submission Rejected',
        message:
          'Submission archived with audit reason; student details remain preserved.',
      });
      setRejectModalSub(null);
      setRejectReason('');
      await refreshAll();
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Rejection Failed',
        message: err.message,
      });
    } finally {
      setActionBusy(false);
    }
  }

  async function handleConfirmMerge(e) {
    e.preventDefault();
    if (!mergeModalSub || !mergeTargetId) return;

    setActionBusy(true);
    try {
      const res = await adminMergeCollegeSubmission(
        mergeModalSub.id,
        mergeTargetId
      );
      setToast({
        type: 'success',
        title: 'Submission Merged',
        message: `Merged into "${res.college?.name || 'Verified College'}" and linked students.`,
      });
      setMergeModalSub(null);
      setMergeTargetId('');
      setMergeSearch('');
      await refreshAll();
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Merge Failed',
        message: err.message,
      });
    } finally {
      setActionBusy(false);
    }
  }

  async function handleToggleCollegeActive(college) {
    setActionBusy(true);
    try {
      await adminUpdateCollege(college.id, { isActive: !college.isActive });
      setToast({
        type: 'success',
        title: college.isActive ? 'College Deactivated' : 'College Activated',
        message: `"${college.name}" is now ${college.isActive ? 'inactive' : 'active'}.`,
      });
      await refreshAll();
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Update Failed',
        message: err.message,
      });
    } finally {
      setActionBusy(false);
    }
  }

  async function handleSaveCollegeForm(e) {
    e.preventDefault();
    setActionBusy(true);
    try {
      if (collegeFormModal.mode === 'create') {
        await adminCreateCollege(collegeForm);
        setToast({
          type: 'success',
          title: 'College Added',
          message: `"${collegeForm.name}" added to the verified directory.`,
        });
      } else {
        await adminUpdateCollege(collegeFormModal.college.id, collegeForm);
        setToast({
          type: 'success',
          title: 'College Updated',
          message: `"${collegeForm.name}" updated successfully.`,
        });
      }
      setCollegeFormModal(null);
      await refreshAll();
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Save Failed',
        message: err.message,
      });
    } finally {
      setActionBusy(false);
    }
  }

  const summary = analytics?.summary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            College Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Verify student-submitted institutions, manage the Indian college directory, and track verified college analytics.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCollegeForm({
              name: '',
              state: '',
              city: '',
              category: 'colleges',
              management: '',
              website: '',
            });
            setCollegeFormModal({ mode: 'create', college: null });
          }}
          className="inline-flex items-center gap-1.5 self-start rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Add Verified College
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Verified Directory"
          value={Number(summary.activeDirectoryColleges || 0).toLocaleString()}
          subtitle={`${Number(summary.totalDirectoryColleges || 0).toLocaleString()} total in DB`}
          icon={Building2}
          variant="indigo"
        />
        <StatsCard
          title="Pending Submissions"
          value={summary.pendingSubmissionsCount || 0}
          subtitle={`${summary.pendingStudentsCount || 0} awaiting verification`}
          icon={Clock}
          variant="amber"
        />
        <StatsCard
          title="Verified Students"
          value={summary.verifiedStudentsCount || 0}
          subtitle="Linked to verified college IDs"
          icon={ShieldCheck}
          variant="emerald"
        />
        <StatsCard
          title="Rejected / Legacy"
          value={(summary.rejectedStudentsCount || 0) + (summary.legacyStudentsCount || 0)}
          subtitle={`${summary.rejectedStudentsCount || 0} rejected • ${summary.legacyStudentsCount || 0} legacy`}
          icon={Users}
          variant="slate"
        />
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          {
            id: 'pending',
            label: `Pending College Submissions (${summary.pendingSubmissionsCount || 0})`,
            icon: Clock,
          },
          {
            id: 'approved',
            label: 'Approved Colleges',
            icon: CheckCircle2,
          },
          {
            id: 'analytics',
            label: 'Analytics & Audit Logs',
            icon: BarChart3,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                active
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Pending College Submissions */}
      {activeTab === 'pending' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={subQuery}
                onChange={(e) => setSubQuery(e.target.value)}
                placeholder="Search submitted college, city, state..."
                className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <select
              value={subStatusFilter}
              onChange={(e) => setSubStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="pending">Pending Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="merged">Merged</option>
              <option value="all">All Submissions</option>
            </select>
          </div>

          {subLoading ? (
            <div className="flex items-center justify-center py-12 text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
              Loading college submissions...
            </div>
          ) : submissions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
              No {subStatusFilter !== 'all' ? subStatusFilter : ''} college submissions found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                    <th className="px-4 py-3">Submitted College</th>
                    <th className="px-4 py-3">State &amp; City</th>
                    <th className="px-4 py-3">Submitted</th>
                    <th className="px-4 py-3">Students</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {submissions.map((sub) => (
                    <tr
                      key={sub.id}
                      className={
                        highlightedSubmissionId &&
                        highlightedSubmissionId === sub.id
                          ? 'bg-indigo-50/70 ring-1 ring-inset ring-indigo-300'
                          : 'hover:bg-slate-50/70'
                      }
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {sub.submittedName}
                        </p>
                        {sub.submittedBy && (
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            By {sub.submittedBy.name} ({sub.submittedBy.email})
                          </p>
                        )}
                        {sub.status === 'rejected' && sub.rejectionReason && (
                          <p className="mt-1 text-[11px] text-red-600">
                            Reason: {sub.rejectionReason}
                          </p>
                        )}
                        {sub.linkedCollegeId && (
                          <p className="mt-1 text-[11px] text-emerald-700">
                            Linked: {sub.linkedCollegeId.name} (
                            {sub.linkedCollegeId.collegeCode})
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <p className="font-medium text-slate-800">{sub.city}</p>
                        <p className="text-[11px] text-slate-500">{sub.state}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {sub.createdAt
                          ? new Date(sub.createdAt).toLocaleDateString()
                          : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                          <Users className="h-3 w-3" />
                          {sub.associatedStudentCount || 1}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ring-1 ${
                            STATUS_BADGES[sub.status] ||
                            'bg-slate-100 text-slate-700 ring-slate-200'
                          }`}
                        >
                          {sub.status}
                        </span>
                        {sub.reviewedBy && (
                          <p className="mt-1 text-[10px] text-slate-400">
                            By {sub.reviewedBy.name}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {sub.status === 'pending' ? (
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => handleApproveSubmission(sub)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => {
                                setMergeModalSub(sub);
                                setMergeSearch(sub.city || '');
                                setMergeTargetId('');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                            >
                              <GitMerge className="h-3.5 w-3.5" />
                              Merge
                            </button>
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => {
                                setRejectModalSub(sub);
                                setRejectReason('');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            {sub.reviewedAt
                              ? new Date(sub.reviewedAt).toLocaleDateString()
                              : 'Reviewed'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {subPagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span>
                Page {subPagination.page} of {subPagination.totalPages} (
                {subPagination.total} total)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={subPagination.page <= 1}
                  onClick={() => loadSubmissions(subPagination.page - 1)}
                  className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={subPagination.page >= subPagination.totalPages}
                  onClick={() => loadSubmissions(subPagination.page + 1)}
                  className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: Approved Colleges Directory */}
      {activeTab === 'approved' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={colQuery}
                onChange={(e) => setColQuery(e.target.value)}
                placeholder="Search name, city, AISHE code..."
                className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <select
              value={colStateFilter}
              onChange={(e) => setColStateFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="">All States &amp; UTs</option>
              {states.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name} ({Number(s.collegeCount || 0).toLocaleString()})
                </option>
              ))}
            </select>

            <select
              value={colStatusFilter}
              onChange={(e) => setColStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>

          {colLoading ? (
            <div className="flex items-center justify-center py-12 text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
              Loading directory...
            </div>
          ) : colleges.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
              No matching colleges in the directory.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                    <th className="px-4 py-3">College</th>
                    <th className="px-4 py-3">State &amp; City</th>
                    <th className="px-4 py-3">Source / Type</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {colleges.map((col) => (
                    <tr key={col.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{col.name}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                          {col.collegeCode}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <p className="font-medium text-slate-800">{col.city}</p>
                        <p className="text-[11px] text-slate-500">{col.state}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        <p className="truncate max-w-[220px]">{col.source}</p>
                        {col.category && (
                          <span className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] capitalize">
                            {col.category}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                            col.isActive
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                              : 'bg-slate-100 text-slate-600 ring-slate-200'
                          }`}
                        >
                          {col.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setCollegeForm({
                                name: col.name,
                                state: col.state,
                                city: col.city,
                                category: col.category || 'colleges',
                                management: col.management || '',
                                website: col.website || '',
                              });
                              setCollegeFormModal({ mode: 'edit', college: col });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => handleToggleCollegeActive(col)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                              col.isActive
                                ? 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            <Power className="h-3 w-3" />
                            {col.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {colPagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span>
                Page {colPagination.page} of {colPagination.totalPages} (
                {Number(colPagination.total || 0).toLocaleString()} colleges)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={colPagination.page <= 1}
                  onClick={() => loadColleges(colPagination.page - 1)}
                  className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={colPagination.page >= colPagination.totalPages}
                  onClick={() => loadColleges(colPagination.page + 1)}
                  className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: College Analytics & Audit History */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {analyticsLoading ? (
            <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-12 text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
              Computing college analytics...
            </div>
          ) : (
            <>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Verified College Students &amp; Event Participation
                    </h2>
                    <p className="text-xs text-slate-500">
                      Grouped strictly by unique verified college ID (separate cities/states are never merged). Unverified/legacy participations:{' '}
                      <strong>{summary.unverifiedEventParticipations || 0}</strong>.
                    </p>
                  </div>
                </div>

                {!analytics?.verifiedCollegesBreakdown?.length ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No verified college student signups or event participations recorded yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                          <th className="px-4 py-2.5">Verified College</th>
                          <th className="px-4 py-2.5">City &amp; State</th>
                          <th className="px-4 py-2.5">Registered Students</th>
                          <th className="px-4 py-2.5">Event Participations</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {analytics.verifiedCollegesBreakdown.map((row) => (
                          <tr key={row.collegeId}>
                            <td className="px-4 py-2.5 font-semibold text-slate-900">
                              {row.name}{' '}
                              <span className="ml-1 font-mono text-[10px] font-normal text-slate-400">
                                {row.collegeCode}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-slate-600">
                              {row.city}, {row.state}
                            </td>
                            <td className="px-4 py-2.5 font-semibold text-indigo-700">
                              {row.studentCount}
                            </td>
                            <td className="px-4 py-2.5 font-semibold text-emerald-700">
                              {row.eventParticipations}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h3 className="mb-3 text-sm font-semibold text-slate-900">
                    Students by State / UT
                  </h3>
                  {!analytics?.stateDistribution?.length ? (
                    <p className="py-4 text-xs text-slate-500">
                      No state-tagged student accounts yet.
                    </p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {analytics.stateDistribution.map((st) => (
                        <div
                          key={st.state}
                          className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
                        >
                          <span className="font-medium text-slate-800">
                            {st.state}
                          </span>
                          <span className="text-slate-600">
                            <strong>{st.verifiedStudents}</strong> verified •{' '}
                            {st.unverifiedStudents} unverified
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h3 className="mb-3 text-sm font-semibold text-slate-900">
                    Recent College Verification Audit Log
                  </h3>
                  {!analytics?.recentAuditLogs?.length ? (
                    <p className="py-4 text-xs text-slate-500">
                      No verification actions logged yet.
                    </p>
                  ) : (
                    <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto text-xs">
                      {analytics.recentAuditLogs.map((log) => (
                        <div key={log._id} className="py-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-800">
                              {log.action}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {log.createdAt
                                ? new Date(log.createdAt).toLocaleString()
                                : ''}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-600">
                            {log.actorName || log.actorRole}
                            {log.reason ? ` — ${log.reason}` : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </>
          )}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectModalSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-bold text-slate-900">
              Reject College Submission
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Rejecting <strong>{rejectModalSub.submittedName}</strong> (
              {rejectModalSub.city}, {rejectModalSub.state}). Student details remain preserved.
            </p>
            <textarea
              required
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Provide a clear reason (e.g. Invalid institution name, please select AISHE entry)"
              className="mt-4 w-full rounded-xl border border-slate-300 p-3 text-xs outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalSub(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Merge Duplicate Submission Modal */}
      {mergeModalSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmMerge}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Merge Duplicate Submission
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Link <strong>{mergeModalSub.submittedName}</strong> (
                  {mergeModalSub.city}, {mergeModalSub.state}) into an existing verified college.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMergeModalSub(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <input
                type="text"
                value={mergeSearch}
                onChange={(e) => setMergeSearch(e.target.value)}
                placeholder="Search target verified college in same state..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            <div className="mt-3 max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
              {mergeSearching ? (
                <div className="p-4 text-center text-xs text-slate-500">
                  Searching verified colleges...
                </div>
              ) : mergeCandidates.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">
                  No matching verified colleges found in {mergeModalSub.state}.
                </div>
              ) : (
                mergeCandidates.map((col) => (
                  <label
                    key={col.id}
                    className={`flex cursor-pointer items-center gap-2.5 px-3 py-2.5 text-xs ${
                      mergeTargetId === col.id
                        ? 'bg-indigo-50'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="merge-target"
                      value={col.id}
                      checked={mergeTargetId === col.id}
                      onChange={() => setMergeTargetId(col.id)}
                    />
                    <div>
                      <p className="font-semibold text-slate-900">{col.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {col.city}, {col.state} • {col.collegeCode}
                      </p>
                    </div>
                  </label>
                ))
              )}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMergeModalSub(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusy || !mergeTargetId}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Merge &amp; Link Students
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create / Edit Verified College Modal */}
      {collegeFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveCollegeForm}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {collegeFormModal.mode === 'create'
                  ? 'Add Verified College'
                  : 'Edit College Details'}
              </h3>
              <button
                type="button"
                onClick={() => setCollegeFormModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  College Name *
                </label>
                <input
                  type="text"
                  required
                  value={collegeForm.name}
                  onChange={(e) =>
                    setCollegeForm((f) => ({ ...f, name: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    State / UT *
                  </label>
                  <select
                    required
                    value={collegeForm.state}
                    onChange={(e) =>
                      setCollegeForm((f) => ({ ...f, state: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  >
                    <option value="">Select state</option>
                    {states.map((s) => (
                      <option key={s.name} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    City / District *
                  </label>
                  <input
                    type="text"
                    required
                    value={collegeForm.city}
                    onChange={(e) =>
                      setCollegeForm((f) => ({ ...f, city: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Category
                  </label>
                  <input
                    type="text"
                    value={collegeForm.category}
                    onChange={(e) =>
                      setCollegeForm((f) => ({ ...f, category: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Website
                  </label>
                  <input
                    type="text"
                    value={collegeForm.website}
                    onChange={(e) =>
                      setCollegeForm((f) => ({ ...f, website: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCollegeFormModal(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Save College
              </button>
            </div>
          </form>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
