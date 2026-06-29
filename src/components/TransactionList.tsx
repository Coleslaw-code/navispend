'use client';

import { useState } from 'react';

interface Transaction {
  id: number;
  amount: number;
  category: string;
  date: string;
  store_name: string | null;
  location_address: string | null;
  notes: string | null;
  created_at: string;
}

const CATEGORY_EMOJI: Record<string, string> = {
  'Food & Dining': '🍔',
  'Transportation': '🚗',
  'Entertainment': '🎬',
  'Shopping': '🛍️',
  'Utilities': '⚡',
  'Healthcare': '💊',
  'Housing': '🏠',
  'Education': '📚',
  'Travel': '✈️',
  'Other': '📌',
};

const CATEGORY_BG: Record<string, string> = {
  'Food & Dining': 'bg-orange-100 text-orange-700',
  'Transportation': 'bg-blue-100 text-blue-700',
  'Entertainment': 'bg-purple-100 text-purple-700',
  'Shopping': 'bg-pink-100 text-pink-700',
  'Utilities': 'bg-yellow-100 text-yellow-700',
  'Healthcare': 'bg-red-100 text-red-700',
  'Housing': 'bg-indigo-100 text-indigo-700',
  'Education': 'bg-cyan-100 text-cyan-700',
  'Travel': 'bg-teal-100 text-teal-700',
  'Other': 'bg-gray-100 text-gray-700',
};

function groupByDate(transactions: Transaction[]) {
  const groups: Record<string, Transaction[]> = {};
  for (const tx of transactions) {
    if (!groups[tx.date]) groups[tx.date] = [];
    groups[tx.date].push(tx);
  }
  return groups;
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00');
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

interface TransactionListProps {
  transactions: Transaction[];
  onDelete: (id: number) => void;
}

export default function TransactionList({ transactions, onDelete }: TransactionListProps) {
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  async function handleDelete(id: number) {
    setDeletingId(id);
    await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
    onDelete(id);
    setDeletingId(null);
    setConfirmId(null);
  }

  if (transactions.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 text-center">
        <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
          <svg className="w-8 h-8 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        </div>
        <p className="text-gray-500 font-medium">No transactions yet</p>
        <p className="text-gray-400 text-sm mt-1">Add your first expense above</p>
      </div>
    );
  }

  const grouped = groupByDate(transactions);
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Recent Transactions</h2>
        <span className="text-xs text-gray-400">{transactions.length} total</span>
      </div>
      <div className="divide-y divide-gray-50 max-h-[480px] overflow-y-auto">
        {sortedDates.map(date => (
          <div key={date}>
            <div className="px-6 py-2 bg-gray-50/70 sticky top-0">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{formatDate(date)}</p>
            </div>
            {grouped[date].map(tx => (
              <div key={tx.id} className="px-6 py-3.5 flex items-center gap-4 hover:bg-gray-50/60 group">
                {/* Icon */}
                <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-lg flex-shrink-0">
                  {CATEGORY_EMOJI[tx.category] || '📌'}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-gray-900 font-semibold text-sm truncate">
                    {tx.store_name || 'Unknown'}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${CATEGORY_BG[tx.category] || 'bg-gray-100 text-gray-700'}`}>
                      {tx.category}
                    </span>
                    {tx.location_address && (
                      <span className="text-xs text-gray-400 flex items-center gap-0.5 truncate">
                        <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        </svg>
                        {tx.location_address}
                      </span>
                    )}
                  </div>
                </div>

                {/* Amount + delete */}
                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className="text-gray-900 font-bold">${tx.amount.toFixed(2)}</span>
                  {confirmId === tx.id ? (
                    <div className="flex gap-1">
                      <button
                        onClick={() => handleDelete(tx.id)}
                        disabled={deletingId === tx.id}
                        className="text-xs bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded-lg"
                      >
                        {deletingId === tx.id ? '…' : 'Yes'}
                      </button>
                      <button
                        onClick={() => setConfirmId(null)}
                        className="text-xs bg-gray-200 hover:bg-gray-300 text-gray-600 px-2 py-1 rounded-lg"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmId(tx.id)}
                      className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-400 transition-opacity p-1 rounded-lg"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
