import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth';
import { getBudgetSummary, updateUser } from '@/lib/db';

export async function GET(request: NextRequest) {
  const auth = getUserFromRequest(request);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const month = new URL(request.url).searchParams.get('month') || new Date().toISOString().slice(0, 7);
  return NextResponse.json(await getBudgetSummary(auth.userId, month));
}

export async function PUT(request: NextRequest) {
  const auth = getUserFromRequest(request);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { monthly_budget } = await request.json();
  if (!monthly_budget || monthly_budget <= 0) {
    return NextResponse.json({ error: 'Budget must be a positive number' }, { status: 400 });
  }
  await updateUser(auth.userId, { monthly_budget: Number(monthly_budget) });
  return NextResponse.json({ monthly_budget });
}
