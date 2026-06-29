'use client';

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface CategoryRow {
  category: string;
  total: number;
  count: number;
}

const COLORS: Record<string, string> = {
  'Food & Dining': '#f97316',
  'Transportation': '#3b82f6',
  'Entertainment': '#a855f7',
  'Shopping': '#ec4899',
  'Utilities': '#eab308',
  'Healthcare': '#ef4444',
  'Housing': '#6366f1',
  'Education': '#06b6d4',
  'Travel': '#14b8a6',
  'Other': '#6b7280',
};

function colorFor(category: string) {
  return COLORS[category] ?? '#6b7280';
}

interface Props {
  data: CategoryRow[];
  totalSpent: number;
}

function CustomTooltip({ active, payload }: { active?: boolean; payload?: { name: string; value: number }[] }) {
  if (!active || !payload?.length) return null;
  const { name, value } = payload[0];
  return (
    <div className="bg-gray-900 text-white px-3 py-2 rounded-xl text-sm shadow-xl border border-gray-700">
      <p className="font-semibold">{name}</p>
      <p className="text-emerald-400 font-bold">${(value as number).toFixed(2)}</p>
    </div>
  );
}

function CustomLegend({ data, totalSpent }: { data: CategoryRow[]; totalSpent: number }) {
  return (
    <div className="space-y-1.5 mt-4">
      {data.map(row => (
        <div key={row.category} className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: colorFor(row.category) }} />
            <span className="text-sm text-gray-600 truncate">{row.category}</span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0 ml-2">
            <span className="text-xs text-gray-400">{totalSpent > 0 ? ((row.total / totalSpent) * 100).toFixed(0) : 0}%</span>
            <span className="text-sm font-semibold text-gray-900 w-16 text-right">${row.total.toFixed(2)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function SpendingPieChart({ data, totalSpent }: Props) {
  if (data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-gray-400 text-sm">
        No spending data yet
      </div>
    );
  }

  const chartData = data.map(d => ({ name: d.category, value: d.total }));

  return (
    <div>
      <div className="relative h-52">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius="52%"
              outerRadius="80%"
              paddingAngle={2}
              dataKey="value"
              strokeWidth={0}
            >
              {chartData.map((entry, i) => (
                <Cell key={i} fill={colorFor(entry.name)} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        {/* Center label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <p className="text-xs text-gray-400 font-medium">Spent</p>
          <p className="text-xl font-bold text-gray-900">${totalSpent.toFixed(0)}</p>
        </div>
      </div>
      <CustomLegend data={data} totalSpent={totalSpent} />
    </div>
  );
}
