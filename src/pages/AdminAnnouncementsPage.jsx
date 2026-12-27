import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Megaphone,
  Pencil,
  Pin,
  PlusCircle,
  Send,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import Toast from '../components/Toast';
import { ACADEMIC_YEAR_OPTIONS, DEPARTMENT_OPTIONS } from '../data/initialData';
import {
  createAnnouncementAdmin,
  getAllEvents,
  getAnnouncements,
  updateAnnouncementAdmin,
} from '../services/eventService';

const STATUS_BADGE = {
  published: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  scheduled: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  draft: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  archived: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
};

export default function AdminAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState([]);
  const [events, setEvents] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '',
    content: '',
    eventId: 'All',
    targetAudience: 'all_students',
    targetDepartments: [],
    targetYears: [],
    imageUrl: '',
    attachmentName: '',
    attachmentUrl: '',
    status: 'published',
    scheduledFor: '',
    isPinned: false,
    isImportant: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, eList] = await Promise.all([
        getAnnouncements({ status: statusFilter, page, limit: 10 }),
        getAllEvents().catch(() => []),
      ]);
      setAnnouncements(aRes.announcements || []);
      setTotalPages(aRes.totalPages || 1);
      setEvents(Array.isArray(eList) ? eList : []);
    } catch (err) {
      setToast({ type: 'error', title: 'Load Error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    const id = setTimeout(loadData, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  function openNewModal() {
    setEditing(null);
    setForm({
      title: '',
      content: '',
      eventId: 'All',
      targetAudience: 'all_students',
      targetDepartments: [],
      targetYears: [],
      imageUrl: '',
      attachmentName: '',
      attachmentUrl: '',
      status: 'published',
      scheduledFor: '',
      isPinned: false,
      isImportant: true,
    });
    setModalOpen(true);
  }

  function openEditModal(item) {
    setEditing(item);
    setForm({
      title: item.title || '',
      content: item.content || '',
      eventId: item.eventId || 'All',
      targetAudience: item.targetAudience || 'all_students',
      targetDepartments: item.targetDepartments || [],
      targetYears: item.targetYears || [],
      imageUrl: item.imageUrl || '',
      attachmentName: item.attachments?.[0]?.name || '',
      attachmentUrl: item.attachments?.[0]?.url || '',
      status: item.status || 'published',
      scheduledFor: item.scheduledFor
        ? new Date(item.scheduledFor).toISOString().slice(0, 16)
        : '',
      isPinned: Boolean(item.isPinned),
      isImportant: Boolean(item.isImportant),
    });
    setModalOpen(true);
  }

  function toggleSelection(field, val) {
    setForm((prev) => {
      const current = prev[field] || [];
      return {
        ...prev,
        [field]: current.includes(val)
          ? current.filter((x) => x !== val)
          : [...current, val],
      };
    });
  }

  async function handleSave(e) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const payload = {
        title: form.title,
        content: form.content,
        eventId: form.eventId === 'All' ? null : form.eventId,
        targetAudience: form.targetAudience,
        targetDepartments: form.targetDepartments,
        targetYears: form.targetYears,
        imageUrl: form.imageUrl,
        attachments: form.attachmentUrl.trim()
          ? [
              {
                name: form.attachmentName.trim() || 'Attachment Link',
                url: form.attachmentUrl.trim(),
                type: 'link',
              },
            ]
          : [],
        status: form.status,
        scheduledFor:
          form.status === 'scheduled' && form.scheduledFor
            ? new Date(form.scheduledFor).toISOString()
            : null,
        isPinned: form.isPinned,
        isImportant: form.isImportant,
      };

      if (editing) {
        await updateAnnouncementAdmin(editing.id, payload);
        setToast({
          type: 'success',
          title: 'Announcement Updated',
          message: `"${payload.title}" updated.`,
        });
      } else {
        await createAnnouncementAdmin(payload);
        setToast({
          type: 'success',
          title: 'Announcement Created',
          message: `"${payload.title}" saved (${payload.status}).`,
        });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setToast({ type: 'error', title: 'Save Failed', message: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function quickUpdate(item, updates, label) {
    try {
      await updateAnnouncementAdmin(item.id, updates);
      await loadData();
      setToast({
        type: 'info',
        title: label,
        message: `Updated "${item.title}".`,
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Update Failed', message: err.message });
    }
  }

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Manage Event Announcements
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Publish, schedule, pin, and target event updates by audience, department, and year.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
        >
          <PlusCircle className="h-4 w-4" />
          New Announcement
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {['All', 'published', 'scheduled', 'draft', 'archived'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => {
              setStatusFilter(st);
              setPage(1);
            }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
              statusFilter === st
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading announcements...
        </div>
      ) : announcements.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Megaphone className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm font-semibold text-slate-700">
            No announcements match this filter.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:flex-row lg:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[item.status] || STATUS_BADGE.draft}`}
                  >
                    {item.status}
                  </span>
                  {item.isPinned && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                      <Pin className="h-3 w-3" />
                      Pinned
                    </span>
                  )}
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                    {item.event?.title || 'Campus-Wide'} •{' '}
                    {item.targetAudience.replace('_', ' ')}
                  </span>
                </div>
                <h2 className="text-base font-bold text-slate-900">
                  {item.title}
                </h2>
                <p className="line-clamp-2 text-xs text-slate-600">
                  {item.content}
                </p>
                <p className="text-[11px] text-slate-400">
                  Read by {item.readCount || 0} student(s)
                  {item.scheduledFor && item.status === 'scheduled'
                    ? ` • Scheduled for ${new Date(item.scheduledFor).toLocaleString()}`
                    : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {item.status !== 'published' && (
                  <button
                    type="button"
                    onClick={() =>
                      quickUpdate(item, { status: 'published' }, 'Published')
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Publish
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    quickUpdate(
                      item,
                      { isPinned: !item.isPinned },
                      item.isPinned ? 'Unpinned' : 'Pinned'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Pin className="h-3.5 w-3.5" />
                  {item.isPinned ? 'Unpin' : 'Pin'}
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(item)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
                {item.status !== 'archived' && (
                  <button
                    type="button"
                    onClick={() =>
                      quickUpdate(item, { status: 'archived' }, 'Archived')
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Archive
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold disabled:opacity-45"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSave}
            className="animate-modal-enter max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit Announcement' : 'Create Announcement'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <input
                required
                placeholder="Announcement Title *"
                value={form.title}
                onChange={(e) =>
                  setForm((p) => ({ ...p, title: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
              <textarea
                required
                rows={4}
                placeholder="Announcement details *"
                value={form.content}
                onChange={(e) =>
                  setForm((p) => ({ ...p, content: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <select
                  value={form.eventId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, eventId: e.target.value }))
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="All">Campus-Wide (No specific event)</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
                <select
                  value={form.targetAudience}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, targetAudience: e.target.value }))
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="all_students">All Permitted Students</option>
                  <option value="registered_only">
                    Event Registrants Only (Pending + Approved)
                  </option>
                  <option value="approved_only">
                    Approved Registrants Only
                  </option>
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, status: e.target.value }))
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="published">Publish Immediately</option>
                  <option value="scheduled">Schedule for Later</option>
                  <option value="draft">Save as Draft</option>
                  <option value="archived">Archived</option>
                </select>
                {form.status === 'scheduled' && (
                  <input
                    required
                    type="datetime-local"
                    value={form.scheduledFor}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, scheduledFor: e.target.value }))
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                )}
              </div>

              <input
                placeholder="Optional image banner URL"
                value={form.imageUrl}
                onChange={(e) =>
                  setForm((p) => ({ ...p, imageUrl: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  placeholder="Attachment label (optional)"
                  value={form.attachmentName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, attachmentName: e.target.value }))
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Attachment URL (optional)"
                  value={form.attachmentUrl}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, attachmentUrl: e.target.value }))
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-700">
                  Target Departments (leave empty for all)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {DEPARTMENT_OPTIONS.filter((d) => d !== 'Other').map((dept) => {
                    const active = form.targetDepartments.includes(dept);
                    return (
                      <button
                        key={dept}
                        type="button"
                        onClick={() =>
                          toggleSelection('targetDepartments', dept)
                        }
                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                          active
                            ? 'bg-indigo-600 text-white'
                            : 'border border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                      >
                        {dept}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-700">
                  Target Academic Years (leave empty for all)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {ACADEMIC_YEAR_OPTIONS.filter((y) => y !== 'Other').map(
                    (yr) => {
                      const active = form.targetYears.includes(yr);
                      return (
                        <button
                          key={yr}
                          type="button"
                          onClick={() => toggleSelection('targetYears', yr)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                            active
                              ? 'bg-indigo-600 text-white'
                              : 'border border-slate-200 bg-slate-50 text-slate-600'
                          }`}
                        >
                          {yr}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-slate-700">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isPinned}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, isPinned: e.target.checked }))
                    }
                  />
                  Pin Announcement
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isImportant}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, isImportant: e.target.checked }))
                    }
                  />
                  Send Notification to Target Students
                </label>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Save Announcement'}
              </button>
            </div>
          </form>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
