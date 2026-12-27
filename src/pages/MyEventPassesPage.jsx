import {
  Compass,
  Loader2,
  QrCode,
  Search,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DigitalEventPassCard from '../components/DigitalEventPassCard';
import EventPassModal from '../components/EventPassModal';
import { getMyPasses } from '../services/eventService';

export default function MyEventPassesPage() {
  const [passes, setPasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedPass, setSelectedPass] = useState(null);

  const loadPasses = useCallback(async () => {
    try {
      setLoadError('');
      const list = await getMyPasses();
      setPasses(Array.isArray(list) ? list : []);
    } catch (err) {
      setLoadError(err.message || 'Unable to load your event passes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(loadPasses, 0);
    return () => clearTimeout(id);
  }, [loadPasses]);

  const filteredPasses = passes.filter((p) => {
    if (statusFilter !== 'All' && p.status !== statusFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      String(p.passCode || '').toLowerCase().includes(q) ||
      String(p.registrationId || '').toLowerCase().includes(q) ||
      String(p.event?.title || '').toLowerCase().includes(q) ||
      String(p.teamName || '').toLowerCase().includes(q)
    );
  });

  const activePassesCount = passes.filter((p) => p.status === 'active').length;

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
            <ShieldCheck className="h-3.5 w-3.5" />
            Cryptographic Entry Passes
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            My Event Passes
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {activePassesCount} active QR pass(es) • Digital passes appear here automatically after Admin approval.
          </p>
        </div>

        <Link
          to="/student/registrations"
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <Compass className="h-4 w-4" />
          View Registrations
        </Link>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search pass code, event, registration ID, team..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2 pr-3 pl-9 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {['All', 'active', 'used', 'revoked'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading your digital event passes...
        </div>
      ) : filteredPasses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <QrCode className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h2 className="text-base font-semibold text-slate-800">
            No Digital Event Passes Available
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Active passes are issued automatically once an Administrator approves your event registration. Pending, rejected, or cancelled registrations do not receive entry passes.
          </p>
          <Link
            to="/events"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            <Ticket className="h-4 w-4" />
            Explore Campus Events
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {filteredPasses.map((pass) => (
            <DigitalEventPassCard
              key={pass.id}
              pass={pass}
              onOpenModal={setSelectedPass}
            />
          ))}
        </div>
      )}

      <EventPassModal
        pass={selectedPass}
        onClose={() => setSelectedPass(null)}
      />
    </div>
  );
}
