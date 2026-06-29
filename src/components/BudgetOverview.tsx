'use client';

interface CategoryRow {
  category: string;
  total: number;
  count: number;
}

interface BudgetData {
  monthly_budget: number;
  total_spent: number;
  remaining: number;
  percentage_used: number;
  category_breakdown: CategoryRow[];
  month: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  'Food & Dining': 'bg-orange-400',
  'Transportation': 'bg-blue-400',
  'Entertainment': 'bg-purple-400',
  'Shopping': 'bg-pink-400',
  'Utilities': 'bg-yellow-400',
  'Healthcare': 'bg-red-400',
  'Housing': 'bg-indigo-400',
  'Education': 'bg-cyan-400',
  'Travel': 'bg-teal-400',
  'Other': 'bg-gray-400',
};

function pct(value: number, total: number) {
  if (!total) return 0;
  return Math.min((value / total) * 100, 100);
}

export default function BudgetOverview({ data }: { data: BudgetData }) {
  const { monthly_budget, total_spent, remaining, percentage_used, category_breakdown } = data;
  const isOver = remaining < 0;

  const progressColor =
    percentage_used >= 90 ? 'bg-red-500'
    : percentage_used >= 75 ? 'bg-amber-500'
    : 'bg-emerald-500';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Main budget card */}
      <div className="lg:col-span-2 bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Monthly Budget</h2>
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${isOver ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-700'}`}>
            {isOver ? 'Over budget' : `${(100 - percentage_used).toFixed(0)}% remaining`}
          </span>
        </div>

        <div className="flex items-end gap-3 mb-5">
          <span className="text-4xl font-bold text-gray-900">${total_spent.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          <span className="text-gray-400 mb-1 text-sm">of <span className="font-semibold text-gray-600">${monthly_budget.toLocaleString()}</span></span>
        </div>

        {/* Progress bar */}
        <div className="h-3 bg-gray-100 rounded-full overflow-hidden mb-4">
          <div
            className={`h-full rounded-full transition-all duration-700 ${progressColor}`}
            style={{ width: `${percentage_used}%` }}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-gray-50 rounded-xl p-3">
            <p className="text-xs text-gray-500 mb-0.5">Total Spent</p>
            <p className="text-lg font-bold text-gray-900">
              ${total_spent.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
          <div className={`rounded-xl p-3 ${isOver ? 'bg-red-50' : 'bg-emerald-50'}`}>
            <p className={`text-xs mb-0.5 ${isOver ? 'text-red-500' : 'text-emerald-600'}`}>
              {isOver ? 'Over by' : 'Remaining'}
            </p>
            <p className={`text-lg font-bold ${isOver ? 'text-red-600' : 'text-emerald-700'}`}>
              ${Math.abs(remaining).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
        </div>
      </div>

      {/* Category breakdown */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">By Category</h2>
        {category_breakdown.length === 0 ? (
          <p className="text-gray-400 text-sm text-center py-8">No spending yet</p>
        ) : (
          <div className="space-y-3">
            {category_breakdown.slice(0, 6).map(cat => (
              <div key={cat.category}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <div className={`w-2.5 h-2.5 rounded-full ${CATEGORY_COLORS[cat.category] || 'bg-gray-400'}`} />
                    <span className="text-sm text-gray-700 font-medium">{cat.category}</span>
                  </div>
                  <span className="text-sm font-semibold text-gray-900">
                    ${cat.total.toFixed(2)}
                  </span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${CATEGORY_COLORS[cat.category] || 'bg-gray-400'}`}
                    style={{ width: `${pct(cat.total, total_spent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
