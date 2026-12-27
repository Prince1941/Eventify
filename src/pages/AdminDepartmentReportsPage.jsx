import {
  AlertTriangle,
  Download,
  Loader2,
  Printer,
  Trophy,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import AdminSectionNav from '../components/AdminSectionNav';
import { CATEGORY_STYLES } from '../components/EventMediaBanner';
import Toast from '../components/Toast';
import { ACADEMIC_YEAR_OPTIONS } from '../data/initialData';
import {
  downloadDepartmentReportsCsvBlob,
  getDepartmentReportsAdmin,
} from '../services/eventService';

const CATEGORIES = Object.keys(CATEGORY_STYLES);

export default function AdminDepartmentReportsPage() {
  const [report, setReport] = useState({
    departments: [],
    departmentLeaderboard: [],
    academicYears: [],
    participationTrends: [],
    smallSampleNotice: '',
  });
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [category, setCategory] = useState('All');
  const [academicYear, setAcademicYear] = useState('All');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getDepartmentReportsAdmin({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        category,
        academicYear,
      });
      if (res) setReport(res);
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Report Load Failed',
        message: err.message,
      });
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, category, academicYear]);

  useEffect(() => {
    const id = setTimeout(loadReports, 0);
    return () => clearTimeout(id);
  }, [loadReports]);

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Department &amp; Academic-Year Reports
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Cross-department participation, unique students, attendance rates, volunteering, feedback ratings, and leaderboard points.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Report
          </button>
          <button
            type="button"
            onClick={() =>
              downloadDepartmentReportsCsvBlob({
                startDate: startDate || undefined,
                endDate: endDate || undefined,
                category,
                academicYear,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="print:hidden">
        <AdminSectionNav />
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
          aria-label="Start date"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
          aria-label="End date"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
        >
          <option value="All">All Event Categories</option>
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <select
          value={academicYear}
          onChange={(e) => setAcademicYear(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
        >
          <option value="All">All Academic Years</option>
          {ACADEMIC_YEAR_OPTIONS.filter((y) => y !== 'Other').map((yr) => (
            <option key={yr} value={yr}>
              {yr}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Compiling department reports...
        </div>
      ) : (
        <>
          {report.smallSampleNotice && (
            <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{report.smallSampleNotice}</span>
            </div>
          )}

          {/* Department Comparison Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                Department Registrations vs. Verified Attendance
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.departments}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="department" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="registeredStudents" name="Registered Seats" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="attendedCount" name="Attended" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                Academic-Year Comparison &amp; Monthly Trend
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={report.participationTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="total"
                      name="Participants"
                      stroke="#7c3aed"
                      strokeWidth={2.5}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Department Metrics Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                Department Breakdown Table
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Reg. / Unique</th>
                    <th className="px-4 py-3">Attended (%)</th>
                    <th className="px-4 py-3">Events</th>
                    <th className="px-4 py-3">Volunteers</th>
                    <th className="px-4 py-3">Avg Rating</th>
                    <th className="px-4 py-3">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.departments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No department records available for these filters.
                      </td>
                    </tr>
                  ) : (
                    report.departments.map((d) => (
                      <tr key={d.department} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {d.department}
                          {d.smallSampleSize && (
                            <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              Small sample (&lt;3)
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {d.registeredStudents} / <strong>{d.uniqueParticipants}</strong>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {d.attendedCount} ({d.attendanceRate}%)
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {d.eventsParticipated}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {d.volunteerCount} ({d.volunteerHours} hrs)
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {d.averageRating !== null
                            ? `${d.averageRating}★ (${d.feedbackCount})`
                            : 'N/A'}
                        </td>
                        <td className="px-4 py-3 font-bold text-indigo-700">
                          {d.leaderboardPoints} pts ({d.totalBadges} badges)
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Academic Year & Department Leaderboard */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                Academic-Year Comparisons
              </h2>
              <div className="divide-y divide-slate-100 text-xs">
                {report.academicYears.map((y) => (
                  <div
                    key={y.academicYear}
                    className="flex items-center justify-between py-2.5"
                  >
                    <span className="font-semibold text-slate-800">
                      {y.academicYear}
                    </span>
                    <span className="text-slate-600">
                      {y.registeredStudents} reg • {y.attendedCount} attended •{' '}
                      {y.volunteerCount} vol •{' '}
                      {y.averageRating !== null ? `${y.averageRating}★` : 'No rating'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Trophy className="h-4 w-4 text-amber-500" />
                Department Engagement Leaderboard
              </h2>
              <div className="divide-y divide-slate-100 text-xs">
                {report.departmentLeaderboard.map((dl, idx) => (
                  <div
                    key={dl.department}
                    className="flex items-center justify-between py-2.5"
                  >
                    <span className="font-semibold text-slate-800">
                      #{idx + 1} {dl.department}
                    </span>
                    <span className="font-bold text-indigo-700">
                      {dl.leaderboardPoints} pts • {dl.totalBadges} badges
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
