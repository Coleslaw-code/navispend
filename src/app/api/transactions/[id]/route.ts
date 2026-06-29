import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth';
import { getTransactionById, updateTransaction, deleteTransaction } from '@/lib/db';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = getUserFromRequest(request);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const tx = await getTransactionById(parseInt(params.id), auth.userId);
  if (!tx) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ transaction: tx });
}

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = getUserFromRequest(request);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  const tx = await updateTransaction(parseInt(params.id), auth.userId, {
    amount: body.amount ? parseFloat(body.amount) : undefined,
    category: body.category,
    date: body.date,
    store_name: body.store_name,
    location_address: body.location_address,
    latitude: body.latitude,
    longitude: body.longitude,
    notes: body.notes,
  });
  if (!tx) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ transaction: tx });
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = getUserFromRequest(request);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const ok = await deleteTransaction(parseInt(params.id), auth.userId);
  if (!ok) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ message: 'Deleted' });
}
