'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from 'recharts';
import SideNav from '@/components/SideNav';
import SpendingPieChart from '@/components/SpendingPieChart';

interface User { id: number; email: string; name: string; monthly_budget: number; }
interface MonthlyTotal { month: string; label: string; total: number; count: number; }
interface TopMerchant { store_name: string; total: number; count: number; }
interface CategoryRow { category: string; total: number; count: number; }
interface Stats {
  total_spent: number; transaction_count: number; avg_per_day: number;
  monthly_budget: number; vs_last_month: number | null; prev_total: number;
  biggest: { store_name: string | null; amount: number; category: string } | null;
}

function monthOptions() {
  const opts = [];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    opts.push({ value, label });
  }
  return opts;
}

function StatCard({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: 'up' | 'down' | 'neutral' }) {
  const subColor = accent === 'up' ? 'text-red-500' : accent === 'down' ? 'text-emerald-500' : 'text-gray-400';
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">{label}</p>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      {sub && <p className={`text-xs mt-1 font-medium ${subColor}`}>{sub}</p>}
    </div>
  );
}

function BarTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-gray-900 text-white px-3 py-2 rounded-xl text-sm shadow-xl border border-gray-700">
      <p className="text-gray-300 mb-0.5">{label}</p>
      <p className="font-bold text-emerald-400">${payload[0].value.toFixed(2)}</p>
    </div>
  );
}

export default function AnalyticsPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [monthlyTotals, setMonthlyTotals] = useState<MonthlyTotal[]>([]);
  const [topMerchants, setTopMerchants] = useState<TopMerchant[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/auth/me').then(r => r.ok ? r.json() : null).then(d => {
      if (!d) { router.push('/login'); return; }
      setUser(d.user);
    });
  }, [router]);

  const fetchAnalytics = useCallback(async () => {
    const res = await fetch(`/api/analytics?month=${month}`);
    if (!res.ok) return;
    const d = await res.json();
    setMonthlyTotals(d.monthly_totals);
    setTopMerchants(d.top_merchants);
    setCategories(d.category_breakdown);
    setStats(d.stats);
    setLoading(false);
  }, [month]);

  useEffect(() => { fetchAnalytics(); }, [fetchAnalytics]);

  if (!user) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="w-8 h-8 border-[3px] border-emerald-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const opts = monthOptions();
  const selectedLabel = opts.find(o => o.value === month)?.label ?? month;

  return (
    <div className="flex min-h-screen bg-gray-50">
      <SideNav user={user} onBudgetUpdate={b => setUser(u => u ? { ...u, monthly_budget: b } : u)} />

      <main className="flex-1 ml-56 p-8 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
            <p className="text-gray-500 text-sm mt-0.5">Deep dive into your spending patterns</p>
          </div>
          <select
            value={month}
            onChange={e => setMonth(e.target.value)}
            className="bg-white border border-gray-200 text-gray-700 text-sm rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm"
          >
            {opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="w-8 h-8 border-[3px] border-emerald-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {/* Stat cards */}
            {stats && (
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                <StatCard
                  label="Total Spent"
                  value={`$${stats.total_spent.toFixed(2)}`}
                  sub={stats.vs_last_month !== null
                    ? `${stats.vs_last_month > 0 ? '+' : ''}${stats.vs_last_month.toFixed(0)}% vs last month`
                    : 'No prior data'}
                  accent={stats.vs_last_month !== null ? (stats.vs_last_month > 0 ? 'up' : 'down') : 'neutral'}
                />
                <StatCard
                  label="Transactions"
                  value={String(stats.transaction_count)}
                  sub={`in ${selectedLabel}`}
                />
                <StatCard
                  label="Daily Average"
                  value={`$${stats.avg_per_day.toFixed(2)}`}
                  sub="per day this month"
                />
                <StatCard
                  label="Biggest Purchase"
                  value={stats.biggest ? `$${stats.biggest.amount.toFixed(2)}` : '—'}
                  sub={stats.biggest?.store_name ?? stats.biggest?.category ?? ''}
                />
              </div>
            )}

            {/* Bar chart + pie chart */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
              {/* Monthly trend */}
              <div className="xl:col-span-2 bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-5">6-Month Spending Trend</h2>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={monthlyTotals} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#9ca3af', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} axisLine={false} tickLine={false}
                      tickFormatter={v => `$${v}`} width={56} />
                    <Tooltip content={<BarTooltip />} cursor={{ fill: '#f3f4f6' }} />
                    {user && (
                      <ReferenceLine y={user.monthly_budget} stroke="#10b981" strokeDasharray="6 3"
                        label={{ value: 'Budget', fill: '#10b981', fontSize: 11, position: 'right' }} />
                    )}
                    <Bar dataKey="total" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={52} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Category pie */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">Category Breakdown</h2>
                <SpendingPieChart
                  data={categories}
                  totalSpent={stats?.total_spent ?? 0}
                />
              </div>
            </div>

            {/* Top merchants */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100">
                <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Top Merchants — {selectedLabel}</h2>
              </div>
              {topMerchants.length === 0 ? (
                <p className="text-gray-400 text-sm text-center py-10">No merchant data for this month</p>
              ) : (
                <div className="divide-y divide-gray-50">
                  {topMerchants.map((m, i) => {
                    const maxTotal = topMerchants[0].total;
                    return (
                      <div key={m.store_name} className="flex items-center gap-4 px-6 py-3.5">
                        <span className="w-6 text-center text-sm font-bold text-gray-300">#{i + 1}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-gray-900 font-semibold text-sm truncate">{m.store_name}</p>
                          <div className="mt-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-400 rounded-full"
                              style={{ width: `${(m.total / maxTotal) * 100}%` }}
                            />
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-gray-900 font-bold text-sm">${m.total.toFixed(2)}</p>
                          <p className="text-gray-400 text-xs">{m.count} visit{m.count !== 1 ? 's' : ''}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
