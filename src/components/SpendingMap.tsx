'use client';

import dynamic from 'next/dynamic';

interface Transaction {
  id: number;
  amount: number;
  store_name: string | null;
  category: string;
  date: string;
  latitude: number | null;
  longitude: number | null;
}

const MapInner = dynamic(() => import('./MapInner'), {
  ssr: false,
  loading: () => (
    <div className="h-full flex items-center justify-center bg-gray-50 rounded-xl">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        <p className="text-gray-400 text-sm">Loading map…</p>
      </div>
    </div>
  ),
});

export default function SpendingMap({ transactions }: { transactions: Transaction[] }) {
  const geoTx = transactions.filter(
    t => t.latitude !== null && t.longitude !== null
  ) as (Transaction & { latitude: number; longitude: number })[];

  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Spending Map</h2>
        <span className="text-xs text-gray-400">{geoTx.length} location{geoTx.length !== 1 ? 's' : ''}</span>
      </div>
      <div className="h-72 sm:h-96 rounded-xl overflow-hidden isolate">
        {geoTx.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center bg-gray-50 rounded-xl border-2 border-dashed border-gray-200">
            <svg className="w-10 h-10 text-gray-300 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <p className="text-gray-400 text-sm font-medium">No locations yet</p>
            <p className="text-gray-300 text-xs mt-1">Add a location when logging transactions</p>
          </div>
        ) : (
          <MapInner transactions={geoTx} />
        )}
      </div>
    </div>
  );
}
