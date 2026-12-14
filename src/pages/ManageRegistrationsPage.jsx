import {
  CalendarDays,
  ClipboardList,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import StatsCard from '../components/StatsCard';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../context/ToastContext';
import { DEMO_USERS } from '../data/initialData';
import {
  cancelRegistration,
  getEvents,
  getRegistrations,
} from '../services/storage';

export default function ManageRegistrationsPage() {
  const { toast } = useToast();

  const [events, setEvents] = useState(() => getEvents());
  const [registrations, setRegistrations] = useState(() => getRegistrations());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEventId, setSelectedEventId] = useState('All');
  const [pendingRemoval, setPendingRemoval] = useState(null);

  const eventsById = new Map(events.map((evt) => [evt.id, evt]));
  const usersByEmail = new Map(
    DEMO_USERS.map((usr) => [usr.email.toLowerCase(), usr])
  );

  const enrichedRegistrations = registrations
    .map((reg) => {
      const email = reg.studentEmail || reg.userEmail || '';
      const event = eventsById.get(reg.eventId);
      const student = usersByEmail.get(email.toLowerCase());
      return {
        ...reg,
        userEmail: email,
        eventTitle: event?.title || 'Unknown Event',
        eventCategory: event?.category || 'General',
        eventDate: event?.date || '—',
        studentName: reg.studentName || student?.name || email,
        studentDepartment: student?.department || 'Student',
      };
    })
    .filter((item) => {
      const matchesEvent =
        selectedEventId === 'All' || item.eventId === selectedEventId;
      const q = searchQuery.toLowerCase();
      const matchesQuery =
        item.userEmail.toLowerCase().includes(q) ||
        item.studentName.toLowerCase().includes(q) ||
        item.eventTitle.toLowerCase().includes(q);
      return matchesEvent && matchesQuery;
    });

  const uniqueEventsWithRegistrations = new Set(
    registrations.map((reg) => reg.eventId)
  ).size;

  function confirmRemoval() {
    if (!pendingRemoval) return;

    const result = cancelRegistration(
      pendingRemoval.eventId,
      pendingRemoval.userEmail
    );
    if (result.success) {
      toast.info(
        'Registration cancelled',
        `Removed ${pendingRemoval.studentName} from "${pendingRemoval.eventTitle}".`
      );
      setEvents(getEvents());
      setRegistrations(getRegistrations());
    } else {
      toast.error('Removal failed', result.message);
    }
    setPendingRemoval(null);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Manage Registrations
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Review student event sign-ups and manage active registrations.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          index={0}
          title="Tracked Registrations"
          value={registrations.length}
          subtitle="Active student records"
          icon={ClipboardList}
          variant="indigo"
        />
        <StatsCard
          index={1}
          title="Events With Sign-Ups"
          value={uniqueEventsWithRegistrations}
          subtitle={`Out of ${events.length} active events`}
          icon={CalendarDays}
          variant="emerald"
        />
        <StatsCard
          index={2}
          title="Total Seats Filled"
          value={events.reduce((sum, evt) => sum + evt.registeredCount, 0)}
          subtitle="Across all campus events"
          icon={Users}
          variant="amber"
        />
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by student name, email, or event..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2.5 pr-3.5 pl-10 text-sm outline-none transition-all focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-100"
          />
        </div>

        <select
          aria-label="Filter by event"
          value={selectedEventId}
          onChange={(e) => setSelectedEventId(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none transition-all focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100"
        >
          <option value="All">All Events</option>
          {events.map((evt) => (
            <option key={evt.id} value={evt.id}>
              {evt.title}
            </option>
          ))}
        </select>
      </div>

      {enrichedRegistrations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <ClipboardList className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h2 className="text-base font-semibold text-slate-800">
            No registration records found
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Student registrations will appear here as students sign up for
            events.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {enrichedRegistrations.map((reg) => (
              <div
                key={reg.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {reg.studentName}
                    </p>
                    <p className="text-xs text-slate-500">{reg.userEmail}</p>
                  </div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                    {reg.eventCategory}
                  </span>
                </div>

                <p className="mt-3 text-sm font-medium text-slate-800">
                  {reg.eventTitle}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Event date: {reg.eventDate}
                </p>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <Button
                    size="sm"
                    variant="dangerOutline"
                    onClick={() => setPendingRemoval(reg)}
                    className="w-full"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove Registration
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop / Tablet Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs md:block">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50/80 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">Student</th>
                    <th className="px-5 py-3.5">Event</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Event Date</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {enrichedRegistrations.map((reg) => (
                    <tr
                      key={reg.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {reg.studentName}
                        </p>
                        <p className="text-xs text-slate-500">{reg.userEmail}</p>
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-800">
                        {reg.eventTitle}
                      </td>
                      <td className="px-5 py-4">
                        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                          {reg.eventCategory}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-600">
                        {reg.eventDate}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Button
                          size="sm"
                          variant="dangerOutline"
                          onClick={() => setPendingRemoval(reg)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingRemoval)}
        onClose={() => setPendingRemoval(null)}
        onConfirm={confirmRemoval}
        title="Remove Registration?"
        message={`Remove ${pendingRemoval?.studentName} from "${pendingRemoval?.eventTitle}"? This will free up 1 seat.`}
        confirmLabel="Remove"
      />
    </div>
  );
}
