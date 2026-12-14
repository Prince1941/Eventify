import {
  CalendarDays,
  ClipboardList,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import StatsCard from '../components/StatsCard';
import { DEMO_USERS } from '../data/initialData';
import {
  cancelRegistration,
  getEvents,
  getRegistrations,
} from '../services/storage';

export default function ManageRegistrationsPage() {
  const [events, setEvents] = useState(() => getEvents());
  const [registrations, setRegistrations] = useState(() => getRegistrations());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEventId, setSelectedEventId] = useState('All');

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

  function handleRemoveRegistration(eventId, userEmail) {
    const result = cancelRegistration(eventId, userEmail);
    if (result.success) {
      setEvents(getEvents());
      setRegistrations(getRegistrations());
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Manage Registrations
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Review student event sign-ups and manage registration records.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          title="Tracked Registrations"
          value={registrations.length}
          subtitle="Stored student sign-ups"
          icon={ClipboardList}
          variant="indigo"
        />
        <StatsCard
          title="Events With Sign-Ups"
          value={uniqueEventsWithRegistrations}
          subtitle={`Out of ${events.length} active events`}
          icon={CalendarDays}
          variant="emerald"
        />
        <StatsCard
          title="Total Campus Seats Filled"
          value={events.reduce((sum, evt) => sum + evt.registeredCount, 0)}
          subtitle="Across all sample & live events"
          icon={Users}
          variant="amber"
        />
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by student name, email, or event..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2 pr-3 pl-9 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <select
          value={selectedEventId}
          onChange={(e) => setSelectedEventId(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-indigo-500"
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
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No registration records match your current filter.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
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
                      <button
                        type="button"
                        onClick={() =>
                          handleRemoveRegistration(reg.eventId, reg.userEmail)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
