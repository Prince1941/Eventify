import {
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  Pencil,
  PlusCircle,
  Power,
  Search,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import StatsCard from '../components/StatsCard';
import Toast from '../components/Toast';
import {
  createVenueAdmin,
  createVenueBooking,
  getAllEvents,
  getAllVenues,
  getVenueBookingsAdmin,
  getVenueCalendar,
  reviewVenueBookingAdmin,
  updateVenueAdmin,
} from '../services/eventService';

const STATUS_BADGE = {
  active: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  inactive: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
  maintenance: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
};

const BOOKING_BADGE = {
  pending: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  rejected: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  cancelled: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
  completed: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
};

export default function AdminVenuesPage() {
  const [activeTab, setActiveTab] = useState('venues');
  const [venues, setVenues] = useState([]);
  const [events, setEvents] = useState([]);
  const [bookingsData, setBookingsData] = useState({
    bookings: [],
    totalCount: 0,
    page: 1,
    totalPages: 1,
  });
  const [calendarData, setCalendarData] = useState({ venues: [], bookings: [] });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [minCapacity, setMinCapacity] = useState('');
  const [facilityFilter, setFacilityFilter] = useState('');
  const [availDate, setAvailDate] = useState('');
  const [availStart, setAvailStart] = useState('');
  const [availEnd, setAvailEnd] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);

  const [bookingStatusFilter, setBookingStatusFilter] = useState('All');
  const [bookingPage, setBookingPage] = useState(1);

  // Venue Modal
  const [venueModalOpen, setVenueModalOpen] = useState(false);
  const [editingVenue, setEditingVenue] = useState(null);
  const [venueForm, setVenueForm] = useState({
    name: '',
    building: '',
    location: '',
    capacity: '100',
    equipment: '',
    facilities: '',
    status: 'active',
    notes: '',
  });
  const [savingVenue, setSavingVenue] = useState(false);

  // Booking Modal
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingForm, setBookingForm] = useState({
    venueId: '',
    eventId: '',
    eventTitle: '',
    date: '',
    startTime: '09:00',
    endTime: '12:00',
    setupBufferMinutes: '30',
    cleanupBufferMinutes: '30',
    expectedParticipants: '50',
    purpose: '',
    autoApprove: true,
  });
  const [savingBooking, setSavingBooking] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [vList, eList, bRes, cRes] = await Promise.all([
        getAllVenues({
          search: searchQuery || undefined,
          minCapacity: minCapacity || undefined,
          facility: facilityFilter || undefined,
          date: availDate || undefined,
          startTime: availStart || undefined,
          endTime: availEnd || undefined,
          availableOnly: availableOnly ? 'true' : undefined,
        }),
        getAllEvents().catch(() => []),
        getVenueBookingsAdmin({
          status: bookingStatusFilter,
          page: bookingPage,
          limit: 10,
        }),
        getVenueCalendar({}),
      ]);
      setVenues(Array.isArray(vList) ? vList : []);
      setEvents(Array.isArray(eList) ? eList : []);
      setBookingsData(
        bRes || { bookings: [], totalCount: 0, page: 1, totalPages: 1 }
      );
      setCalendarData(cRes || { venues: [], bookings: [] });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Load Error',
        message: err.message || 'Unable to load venues and bookings.',
      });
    } finally {
      setLoading(false);
    }
  }, [
    searchQuery,
    minCapacity,
    facilityFilter,
    availDate,
    availStart,
    availEnd,
    availableOnly,
    bookingStatusFilter,
    bookingPage,
  ]);

  useEffect(() => {
    const id = setTimeout(loadAll, 0);
    return () => clearTimeout(id);
  }, [loadAll]);

  function openNewVenue() {
    setEditingVenue(null);
    setVenueForm({
      name: '',
      building: '',
      location: '',
      capacity: '100',
      equipment: '',
      facilities: '',
      status: 'active',
      notes: '',
    });
    setVenueModalOpen(true);
  }

  function openEditVenue(v) {
    setEditingVenue(v);
    setVenueForm({
      name: v.name || '',
      building: v.building || '',
      location: v.location || '',
      capacity: String(v.capacity || 100),
      equipment: (v.equipment || []).join(', '),
      facilities: (v.facilities || []).join(', '),
      status: v.status || 'active',
      notes: v.notes || '',
    });
    setVenueModalOpen(true);
  }

  async function handleSaveVenue(e) {
    e.preventDefault();
    if (savingVenue) return;
    setSavingVenue(true);
    try {
      const payload = {
        ...venueForm,
        capacity: Number(venueForm.capacity),
      };
      if (editingVenue) {
        await updateVenueAdmin(editingVenue.id, payload);
        setToast({
          type: 'success',
          title: 'Venue Updated',
          message: `"${payload.name}" updated cleanly.`,
        });
      } else {
        await createVenueAdmin(payload);
        setToast({
          type: 'success',
          title: 'Venue Created',
          message: `"${payload.name}" added to campus directory.`,
        });
      }
      setVenueModalOpen(false);
      await loadAll();
    } catch (err) {
      setToast({ type: 'error', title: 'Save Failed', message: err.message });
    } finally {
      setSavingVenue(false);
    }
  }

  async function handleToggleActive(v) {
    const next = v.status === 'active' ? 'inactive' : 'active';
    try {
      await updateVenueAdmin(v.id, { status: next });
      await loadAll();
      setToast({
        type: 'info',
        title: `Venue ${next === 'active' ? 'Activated' : 'Deactivated'}`,
        message: `"${v.name}" is now ${next}.`,
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Error', message: err.message });
    }
  }

  async function handleSubmitBooking(e) {
    e.preventDefault();
    if (savingBooking) return;
    setSavingBooking(true);
    try {
      await createVenueBooking({
        ...bookingForm,
        expectedParticipants: Number(bookingForm.expectedParticipants),
        setupBufferMinutes: Number(bookingForm.setupBufferMinutes),
        cleanupBufferMinutes: Number(bookingForm.cleanupBufferMinutes),
        eventId: bookingForm.eventId || undefined,
      });
      setBookingModalOpen(false);
      await loadAll();
      setToast({
        type: 'success',
        title: 'Venue Booking Created',
        message: 'Slot checked for conflicts & buffers and saved.',
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Booking Conflict / Validation',
        message: err.message,
      });
    } finally {
      setSavingBooking(false);
    }
  }

  async function handleReviewBooking(bookingId, status) {
    try {
      await reviewVenueBookingAdmin(bookingId, status, '');
      await loadAll();
      setToast({
        type: status === 'approved' ? 'success' : 'info',
        title: `Booking ${status}`,
        message: `Updated booking status to ${status}.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Approval Blocked',
        message: err.message,
      });
    }
  }

  const bookingsByDate = useMemo(() => {
    const map = new Map();
    for (const b of calendarData.bookings || []) {
      if (!map.has(b.date)) map.set(b.date, []);
      map.get(b.date).push(b);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [calendarData.bookings]);

  const activeVenueCount = venues.filter((v) => v.status === 'active').length;
  const approvedBookingCount = (calendarData.bookings || []).filter(
    (b) => b.status === 'approved'
  ).length;
  const pendingBookingCount = (calendarData.bookings || []).filter(
    (b) => b.status === 'pending'
  ).length;

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Venue Booking &amp; Availability
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage campus venues, setup/cleanup buffers, conflict checks, and booking approvals.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              setBookingForm((prev) => ({
                ...prev,
                venueId: venues[0]?.id || '',
                date: new Date().toISOString().slice(0, 10),
              }));
              setBookingModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            <Calendar className="h-4 w-4" />
            Book Venue Slot
          </button>
          <button
            type="button"
            onClick={openNewVenue}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            <PlusCircle className="h-4 w-4" />
            Add Venue
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          title="Active Campus Venues"
          value={activeVenueCount}
          subtitle={`${venues.length} total venues configured`}
          icon={Building2}
          variant="indigo"
        />
        <StatsCard
          title="Confirmed Bookings"
          value={approvedBookingCount}
          subtitle="Overlap & buffer protected"
          icon={CheckCircle2}
          variant="emerald"
        />
        <StatsCard
          title="Pending Requests"
          value={pendingBookingCount}
          subtitle="Awaiting availability review"
          icon={Clock}
          variant="amber"
        />
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { key: 'venues', label: 'Venues Directory' },
          { key: 'calendar', label: 'Availability Calendar' },
          { key: 'bookings', label: 'Bookings & History' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === tab.key
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading venue management data...
        </div>
      ) : activeTab === 'venues' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search venue, building, location..."
                className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <input
              type="number"
              min="1"
              value={minCapacity}
              onChange={(e) => setMinCapacity(e.target.value)}
              placeholder="Min capacity"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              type="text"
              value={facilityFilter}
              onChange={(e) => setFacilityFilter(e.target.value)}
              placeholder="Facility / equipment"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              type="date"
              value={availDate}
              onChange={(e) => setAvailDate(e.target.value)}
              aria-label="Availability date"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="rounded text-indigo-600"
              />
              Available Only
            </label>
            {availDate && (
              <div className="flex flex-wrap items-center gap-2 lg:col-span-6">
                <span className="text-xs font-semibold text-slate-500">
                  Check slot conflict on {availDate}:
                </span>
                <input
                  type="time"
                  value={availStart}
                  onChange={(e) => setAvailStart(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="time"
                  value={availEnd}
                  onChange={(e) => setAvailEnd(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                />
              </div>
            )}
          </div>

          {venues.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
              No venues match your current filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {venues.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          {v.name}
                        </h3>
                        <p className="flex items-center gap-1 text-xs text-slate-500">
                          <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                          {v.building}
                          {v.location ? ` • ${v.location}` : ''}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[v.status] || STATUS_BADGE.active}`}
                      >
                        {v.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                        <Users className="h-3.5 w-3.5" />
                        Capacity: {v.capacity}
                      </span>
                      {availDate && availStart && availEnd && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            v.isAvailable
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {v.isAvailable ? 'Slot Available' : 'Slot Booked'}
                        </span>
                      )}
                    </div>

                    {(v.facilities?.length > 0 || v.equipment?.length > 0) && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {[...(v.facilities || []), ...(v.equipment || [])].map(
                          (tag) => (
                            <span
                              key={tag}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                            >
                              {tag}
                            </span>
                          )
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => openEditVenue(v)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(v)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Power className="h-3.5 w-3.5" />
                      {v.status === 'active' ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : activeTab === 'calendar' ? (
        <div className="space-y-4">
          {bookingsByDate.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
              No active or pending venue bookings scheduled yet.
            </div>
          ) : (
            bookingsByDate.map(([dateKey, dayBookings]) => (
              <div
                key={dateKey}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
              >
                <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-900">
                  {dateKey}
                </div>
                <div className="divide-y divide-slate-100">
                  {dayBookings.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {b.eventTitle}{' '}
                          <span className="font-mono text-xs text-slate-500">
                            ({b.bookingCode})
                          </span>
                        </p>
                        <p className="text-xs text-slate-600">
                          {b.venue?.name || 'Venue'} • {b.startTime} – {b.endTime}{' '}
                          (Setup {b.setupBufferMinutes}m / Cleanup{' '}
                          {b.cleanupBufferMinutes}m) • {b.expectedParticipants}{' '}
                          expected
                        </p>
                      </div>
                      <span
                        className={`self-start rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize sm:self-auto ${BOOKING_BADGE[b.status] || BOOKING_BADGE.pending}`}
                      >
                        {b.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {['All', 'pending', 'approved', 'rejected', 'cancelled'].map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setBookingStatusFilter(st);
                    setBookingPage(1);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                    bookingStatusFilter === st
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {st}
                </button>
              )
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Booking</th>
                    <th className="px-4 py-3">Venue</th>
                    <th className="px-4 py-3">Schedule &amp; Buffers</th>
                    <th className="px-4 py-3">Expected</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookingsData.bookings.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-slate-500"
                      >
                        No booking requests found.
                      </td>
                    </tr>
                  ) : (
                    bookingsData.bookings.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">
                            {b.eventTitle}
                          </p>
                          <code className="text-[11px] text-slate-500">
                            {b.bookingCode}
                          </code>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {b.venue?.name || 'Venue'}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {b.date} • {b.startTime}–{b.endTime}
                          <p className="text-[10px] text-slate-400">
                            Buffers: {b.setupBufferMinutes}m before /{' '}
                            {b.cleanupBufferMinutes}m after
                          </p>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800">
                          {b.expectedParticipants} / {b.venue?.capacity || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${BOOKING_BADGE[b.status] || BOOKING_BADGE.pending}`}
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {b.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleReviewBooking(b.id, 'approved')
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleReviewBooking(b.id, 'rejected')
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                                >
                                  <XCircle className="h-3 w-3" />
                                  Reject
                                </button>
                              </>
                            )}
                            {b.status === 'approved' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleReviewBooking(b.id, 'cancelled')
                                }
                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {bookingsData.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                <span>
                  Page {bookingsData.page} of {bookingsData.totalPages} (
                  {bookingsData.totalCount} total)
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={bookingPage <= 1}
                    onClick={() => setBookingPage((p) => p - 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold disabled:opacity-45"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={bookingPage >= bookingsData.totalPages}
                    onClick={() => setBookingPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold disabled:opacity-45"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Venue Create / Edit Modal */}
      {venueModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveVenue}
            className="animate-modal-enter w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingVenue ? 'Edit Venue' : 'Add Campus Venue'}
              </h2>
              <button
                type="button"
                onClick={() => setVenueModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                placeholder="Venue Name *"
                value={venueForm.name}
                onChange={(e) =>
                  setVenueForm((p) => ({ ...p, name: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
              <input
                required
                placeholder="Building *"
                value={venueForm.building}
                onChange={(e) =>
                  setVenueForm((p) => ({ ...p, building: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
              <input
                placeholder="Floor / Wing / Location"
                value={venueForm.location}
                onChange={(e) =>
                  setVenueForm((p) => ({ ...p, location: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
              <input
                required
                type="number"
                min="1"
                placeholder="Capacity *"
                value={venueForm.capacity}
                onChange={(e) =>
                  setVenueForm((p) => ({ ...p, capacity: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
              <input
                placeholder="Equipment (comma separated)"
                value={venueForm.equipment}
                onChange={(e) =>
                  setVenueForm((p) => ({ ...p, equipment: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 sm:col-span-2"
              />
              <input
                placeholder="Facilities (comma separated)"
                value={venueForm.facilities}
                onChange={(e) =>
                  setVenueForm((p) => ({ ...p, facilities: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 sm:col-span-2"
              />
              <select
                value={venueForm.status}
                onChange={(e) =>
                  setVenueForm((p) => ({ ...p, status: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 sm:col-span-2"
              >
                <option value="active">Active</option>
                <option value="maintenance">Maintenance</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVenueModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingVenue}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {savingVenue ? 'Saving...' : 'Save Venue'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Booking Modal */}
      {bookingModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmitBooking}
            className="animate-modal-enter w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Reserve Venue Slot
              </h2>
              <button
                type="button"
                onClick={() => setBookingModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                required
                value={bookingForm.venueId}
                onChange={(e) =>
                  setBookingForm((p) => ({ ...p, venueId: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              >
                <option value="">Select Venue *</option>
                {venues
                  .filter((v) => v.status === 'active')
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.building} • Cap {v.capacity})
                    </option>
                  ))}
              </select>
              <select
                value={bookingForm.eventId}
                onChange={(e) => {
                  const evt = events.find((ev) => ev.id === e.target.value);
                  setBookingForm((p) => ({
                    ...p,
                    eventId: e.target.value,
                    eventTitle: evt ? evt.title : p.eventTitle,
                    date: evt?.date || p.date,
                    expectedParticipants: evt
                      ? String(evt.capacity)
                      : p.expectedParticipants,
                  }));
                }}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              >
                <option value="">Optional: Link to Existing Event</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.date})
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Booking / Event Title *"
                value={bookingForm.eventTitle}
                onChange={(e) =>
                  setBookingForm((p) => ({ ...p, eventTitle: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              />
              <input
                required
                type="date"
                value={bookingForm.date}
                onChange={(e) =>
                  setBookingForm((p) => ({ ...p, date: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="number"
                min="1"
                placeholder="Expected Participants"
                value={bookingForm.expectedParticipants}
                onChange={(e) =>
                  setBookingForm((p) => ({
                    ...p,
                    expectedParticipants: e.target.value,
                  }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="time"
                value={bookingForm.startTime}
                onChange={(e) =>
                  setBookingForm((p) => ({ ...p, startTime: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="time"
                value={bookingForm.endTime}
                onChange={(e) =>
                  setBookingForm((p) => ({ ...p, endTime: e.target.value }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min="0"
                placeholder="Setup buffer (mins)"
                value={bookingForm.setupBufferMinutes}
                onChange={(e) =>
                  setBookingForm((p) => ({
                    ...p,
                    setupBufferMinutes: e.target.value,
                  }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min="0"
                placeholder="Cleanup buffer (mins)"
                value={bookingForm.cleanupBufferMinutes}
                onChange={(e) =>
                  setBookingForm((p) => ({
                    ...p,
                    cleanupBufferMinutes: e.target.value,
                  }))
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={bookingForm.autoApprove}
                  onChange={(e) =>
                    setBookingForm((p) => ({
                      ...p,
                      autoApprove: e.target.checked,
                    }))
                  }
                />
                Approve immediately if slot &amp; buffers are free
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBookingModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingBooking}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {savingBooking ? 'Checking...' : 'Reserve Slot'}
              </button>
            </div>
          </form>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
