import { BarChart3, PieChart as PieChartIcon, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const CATEGORY_COLORS = [
  '#4f46e5', // Indigo
  '#7c3aed', // Violet
  '#2563eb', // Blue
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#14b8a6', // Teal
];

const TOOLTIP_STYLE = {
  borderRadius: '12px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.08)',
  fontSize: '12px',
  backgroundColor: '#ffffff',
};

function ChartEmptyState({ icon: Icon, message }) {
  return (
    <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center">
      <Icon className="mb-2 h-8 w-8 text-slate-300" />
      <p className="text-xs font-medium text-slate-500">{message}</p>
    </div>
  );
}

export default function AdminAnalyticsCharts({
  registrationTrends = [],
  categoryDistribution = [],
  popularEvents = [],
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 1. Registration Trends (Area Chart) */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-2">
          <div className="mb-5 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Registration Trends
              </h2>
              <p className="text-xs text-slate-500">
                Active student registrations recorded over time
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>

          {registrationTrends.length === 0 ? (
            <ChartEmptyState
              icon={TrendingUp}
              message="No active registration trends yet. Trends will appear as students register."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={registrationTrends}>
                  <defs>
                    <linearGradient
                      id="registrationTrendFill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Area
                    type="monotone"
                    dataKey="registrations"
                    name="Registrations"
                    stroke="#4f46e5"
                    strokeWidth={2.5}
                    fill="url(#registrationTrendFill)"
                    dot={{ r: 4, fill: '#4f46e5', strokeWidth: 2, stroke: '#fff' }}
                    activeDot={{ r: 6 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* 2. Event Category Distribution (Donut Chart) */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Category Distribution
              </h2>
              <p className="text-xs text-slate-500">
                Events grouped by category
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 ring-1 ring-violet-100">
              <PieChartIcon className="h-4 w-4" />
            </div>
          </div>

          {categoryDistribution.length === 0 ? (
            <ChartEmptyState
              icon={PieChartIcon}
              message="No events published yet to group by category."
            />
          ) : (
            <div>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryDistribution}
                      dataKey="count"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={3}
                    >
                      {categoryDistribution.map((entry, idx) => (
                        <Cell
                          key={entry.category}
                          fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-slate-100 pt-3">
                {categoryDistribution.map((entry, idx) => (
                  <div
                    key={entry.category}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="flex items-center gap-1.5 truncate text-slate-600">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor:
                            CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
                        }}
                      />
                      <span className="truncate">{entry.category}</span>
                    </span>
                    <span className="font-semibold text-slate-900">
                      {entry.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* 3. Popular Events (Bar Chart) */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Popular Events
            </h2>
            <p className="text-xs text-slate-500">
              Events ranked by highest number of active registrations
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
            <BarChart3 className="h-4 w-4" />
          </div>
        </div>

        {popularEvents.length === 0 ? (
          <ChartEmptyState
            icon={BarChart3}
            message="No event registration data available yet."
          />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={popularEvents} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar
                  dataKey="registrations"
                  name="Active Registrations"
                  fill="#4f46e5"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
                <Bar
                  dataKey="capacity"
                  name="Total Capacity"
                  fill="#e2e8f0"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
