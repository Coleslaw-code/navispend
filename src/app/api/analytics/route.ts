import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth';
import { getMonthlyTotals, getTopMerchants, getAnalyticsStats, getBudgetSummary } from '@/lib/db';

export async function GET(request: NextRequest) {
  const auth = getUserFromRequest(request);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const month = new URL(request.url).searchParams.get('month') || new Date().toISOString().slice(0, 7);

  const [monthly_totals, top_merchants, stats, budget_summary] = await Promise.all([
    getMonthlyTotals(auth.userId, 6),
    getTopMerchants(auth.userId, month),
    getAnalyticsStats(auth.userId, month),
    getBudgetSummary(auth.userId, month),
  ]);

  return NextResponse.json({ monthly_totals, top_merchants, stats, category_breakdown: budget_summary.category_breakdown, month });
}
