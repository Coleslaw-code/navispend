import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth';
import { getUserById, updateUser } from '@/lib/db';

export async function GET(request: NextRequest) {
  const auth = getUserFromRequest(request);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = await getUserById(auth.userId);
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const { password_hash: _, ...safe } = user;
  return NextResponse.json({ user: safe });
}

export async function PUT(request: NextRequest) {
  const auth = getUserFromRequest(request);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { name, monthly_budget } = await request.json();
  if (monthly_budget !== undefined && monthly_budget <= 0) {
    return NextResponse.json({ error: 'Budget must be positive' }, { status: 400 });
  }

  const user = await updateUser(auth.userId, { name, monthly_budget });
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const { password_hash: _, ...safe } = user;
  return NextResponse.json({ user: safe });
}
