import {
  AlertTriangle,
  BarChart2,
  CheckCircle2,
  Clock,
  Cpu,
  Loader2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import StatsCard from '../components/StatsCard';
import Toast from '../components/Toast';
import {
  getAiPopularityOverview,
  getAllEvents,
  predictEventPopularityAdmin,
} from '../services/eventService';

const CONFIDENCE_STYLE = {
  high: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  medium: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  low: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  insufficient_data: 'bg-red-50 text-red-700 ring-1 ring-red-200',
};

export default function AiPopularityPage() {
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [overview, setOverview] = useState({
    predictions: [],
    comparisons: [],
  });
  const [activePrediction, setActivePrediction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [predicting, setPredicting] = useState(false);
  const [toast, setToast] = useState(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const [evList, popData] = await Promise.all([
        getAllEvents().catch(() => []),
        getAiPopularityOverview('All'),
      ]);
      const safeEvents = Array.isArray(evList) ? evList : [];
      setEvents(safeEvents);
      if (!selectedEventId && safeEvents.length > 0) {
        setSelectedEventId(safeEvents[0].id);
      }
      if (popData) {
        setOverview(popData);
        if (!activePrediction && popData.predictions?.length > 0) {
          setActivePrediction(popData.predictions[0]);
        }
      }
    } catch (err) {
      setToast({ type: 'error', title: 'Load Error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [selectedEventId, activePrediction]);

  useEffect(() => {
    const id = setTimeout(loadOverview, 0);
    return () => clearTimeout(id);
  }, [loadOverview]);

  async function handlePredict() {
    if (!selectedEventId || predicting) return;
    setPredicting(true);
    try {
      const pred = await predictEventPopularityAdmin(selectedEventId);
      setActivePrediction(pred);
      await loadOverview();
      setToast({
        type: pred.sufficientData ? 'success' : 'info',
        title: pred.sufficientData
          ? 'Demand Prediction Saved'
          : 'Insufficient Historical Data',
        message: pred.sufficientData
          ? `Model ${pred.modelVersion} forecast stored separately from confirmed counts.`
          : pred.insufficientDataReason,
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Prediction Failed',
        message: err.message,
      });
    } finally {
      setPredicting(false);
    }
  }

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
            <TrendingUp className="h-3.5 w-3.5" />
            Statistical Demand Forecasting
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            Event Popularity Predictions
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Forecast registration &amp; attendance ranges from historical Eventify cohorts. Forecasts never overwrite confirmed counts.
          </p>
        </div>
      </div>

      {/* Run Prediction Control */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <select
          value={selectedEventId}
          onChange={(e) => setSelectedEventId(e.target.value)}
          className="flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-medium"
        >
          <option value="">Select event to forecast...</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title} ({ev.category} • {ev.date} • Confirmed:{' '}
              {ev.registeredCount}/{ev.capacity})
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!selectedEventId || predicting}
          onClick={handlePredict}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {predicting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          Run Demand Prediction
        </button>
      </div>

      {/* Active Prediction Card */}
      {activePrediction && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Forecast: {activePrediction.event?.title || 'Selected Event'}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Cpu className="h-3.5 w-3.5 text-indigo-500" />
                  Model: {activePrediction.modelVersion}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-indigo-500" />
                  Predicted:{' '}
                  {new Date(activePrediction.predictedAt).toLocaleString()}
                </span>
                <span>
                  Confirmed Registrations:{' '}
                  <strong>
                    {activePrediction.event?.registeredCount ?? 0} /{' '}
                    {activePrediction.event?.capacity ?? 0}
                  </strong>
                </span>
              </div>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${CONFIDENCE_STYLE[activePrediction.confidence] || CONFIDENCE_STYLE.low}`}
            >
              Confidence: {activePrediction.confidence?.replace('_', ' ')} (
              {activePrediction.confidenceScore}%)
            </span>
          </div>

          {!activePrediction.sufficientData ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{activePrediction.insufficientDataReason}</span>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <StatsCard
                  title="Predicted Reg. Demand"
                  value={activePrediction.expectedRegistrations}
                  subtitle="Forecast only (confirmed stays authoritative)"
                  icon={TrendingUp}
                  variant="indigo"
                />
                <StatsCard
                  title="Expected Attendance Range"
                  value={`${activePrediction.expectedAttendanceRange?.min ?? 0} – ${activePrediction.expectedAttendanceRange?.max ?? 0}`}
                  subtitle={`Hist. turnout ${activePrediction.baselineMetrics?.historicalAvgAttendanceRate}%`}
                  icon={CheckCircle2}
                  variant="emerald"
                />
                <StatsCard
                  title="Est. Capacity Utilization"
                  value={`${activePrediction.estimatedUtilizationPercent ?? 0}%`}
                  subtitle={`Analyzed ${activePrediction.baselineMetrics?.historicalEventsAnalyzed} historical events`}
                  icon={BarChart2}
                  variant="amber"
                />
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-bold text-slate-700 uppercase">
                  Key Prediction Factors
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
                  {(activePrediction.factors || []).map((f, idx) => (
                    <li key={idx}>{f}</li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      )}

      {/* Predicted vs Actual Comparison Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">
            Predicted vs. Actual Post-Event Accuracy Comparison
          </h2>
          <p className="text-xs text-slate-500">
            Compares latest stored forecast against live confirmed registrations and verified attendance.
          </p>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500">
            <Loader2 className="mr-2 inline h-4 w-4 animate-spin text-indigo-600" />
            Loading comparison snapshots...
          </div>
        ) : (overview.comparisons || []).length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No popularity predictions generated yet. Select an event above to run a forecast.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Predicted Demand</th>
                  <th className="px-4 py-3">Confirmed Regs</th>
                  <th className="px-4 py-3">Predicted Attendance</th>
                  <th className="px-4 py-3">Actual Attendance</th>
                  <th className="px-4 py-3">Model / Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.comparisons.map((row) => (
                  <tr key={row.predictionId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {row.eventTitle}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {row.category} • {row.eventDate} ({row.eventStatus})
                      </p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-indigo-700">
                      {row.sufficientData
                        ? `${row.expectedRegistrations} / ${row.capacity}`
                        : 'Insufficient data'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      {row.confirmedRegistrations}
                      {row.registrationVariance !== null && (
                        <span className="ml-1.5 text-[11px] text-slate-500">
                          ({row.registrationVariance >= 0 ? '+' : ''}
                          {row.registrationVariance})
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {row.sufficientData
                        ? `${row.expectedAttendanceRange?.min}–${row.expectedAttendanceRange?.max}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">
                      {row.actualAttendance}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-500">
                      <p>{row.modelVersion}</p>
                      <p>{new Date(row.predictedAt).toLocaleDateString()}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
