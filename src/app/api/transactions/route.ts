import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth';
import { getTransactions, createTransaction } from '@/lib/db';

async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  const candidates = [
    address,
    address.replace(/\s*(ste|suite|apt|unit|#)\s*[a-z0-9]+/gi, '').trim(),
    address.split(',').slice(1).join(',').trim(),
  ].filter(Boolean);

  for (const q of candidates) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1`;
      const res = await fetch(url, { headers: { 'User-Agent': 'NaviSpend/1.0 (personal finance app)' } });
      const data = await res.json();
      if (data?.length > 0) return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    } catch { /* try next */ }
  }
  return null;
}

export async function GET(request: NextRequest) {
  const auth = getUserFromRequest(request);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const month = new URL(request.url).searchParams.get('month') ?? undefined;
  const transactions = await getTransactions(auth.userId, month);
  return NextResponse.json({ transactions });
}

export async function POST(request: NextRequest) {
  const auth = getUserFromRequest(request);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await request.json();
    const { amount, category, date, store_name, location_address, latitude, longitude, receipt_data, notes } = body;

    if (!amount || !date) {
      return NextResponse.json({ error: 'Amount and date are required' }, { status: 400 });
    }

    let resolvedLat = latitude ?? null;
    let resolvedLng = longitude ?? null;
    if (location_address && (resolvedLat === null || resolvedLng === null)) {
      const geo = await geocodeAddress(location_address);
      if (geo) { resolvedLat = geo.lat; resolvedLng = geo.lng; }
    }

    const tx = await createTransaction({
      user_id: auth.userId,
      amount: parseFloat(amount),
      category: category || 'Other',
      date,
      store_name: store_name || null,
      location_address: location_address || null,
      latitude: resolvedLat,
      longitude: resolvedLng,
      receipt_data: receipt_data || null,
      notes: notes || null,
    });

    return NextResponse.json({ transaction: tx }, { status: 201 });
  } catch (err) {
    console.error('Create transaction error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
