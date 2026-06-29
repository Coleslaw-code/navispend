'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import SideNav from '@/components/SideNav';
import TransactionForm from '@/components/TransactionForm';

interface User { id: number; email: string; name: string; monthly_budget: number; }
interface Transaction {
  id: number; amount: number; category: string; date: string;
  store_name: string | null; location_address: string | null; notes: string | null; created_at: string;
}

const CATEGORIES = ['All', 'Food & Dining', 'Transportation', 'Entertainment', 'Shopping', 'Utilities', 'Healthcare', 'Housing', 'Education', 'Travel', 'Other'];

const CATEGORY_EMOJI: Record<string, string> = {
  'Food & Dining': '🍔', 'Transportation': '🚗', 'Entertainment': '🎬',
  'Shopping': '🛍️', 'Utilities': '⚡', 'Healthcare': '💊',
  'Housing': '🏠', 'Education': '📚', 'Travel': '✈️', 'Other': '📌',
};

function monthOptions() {
  const opts = [{ value: '', label: 'All time' }];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    opts.push({ value, label: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) });
  }
  return opts;
}

function exportCSV(transactions: Transaction[]) {
  const headers = ['Date', 'Store', 'Category', 'Amount', 'Location', 'Notes'];
  const rows = transactions.map(tx => [
    tx.date, tx.store_name ?? '', tx.category,
    tx.amount.toFixed(2), tx.location_address ?? '', tx.notes ?? '',
  ]);
  const csv = [headers, ...rows]
    .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `navispend-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function TransactionsPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [month, setMonth] = useState('');
  const [sort, setSort] = useState<'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc'>('date-desc');

  useEffect(() => {
    fetch('/api/auth/me').then(r => r.ok ? r.json() : null).then(d => {
      if (!d) { router.push('/login'); return; }
      setUser(d.user);
    });
  }, [router]);

  const fetchTransactions = useCallback(async () => {
    const params = month ? `?month=${month}` : '';
    const res = await fetch(`/api/transactions${params}`);
    if (res.ok) setTransactions((await res.json()).transactions);
    setLoading(false);
  }, [month]);

  useEffect(() => { fetchTransactions(); }, [fetchTransactions]);

  async function handleDelete(id: number) {
    await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
    setTransactions(p => p.filter(t => t.id !== id));
    setConfirmDelete(null);
  }

  const filtered = useMemo(() => {
    let txs = [...transactions];
    if (search.trim()) {
      const q = search.toLowerCase();
      txs = txs.filter(t =>
        t.store_name?.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.notes?.toLowerCase().includes(q) ||
        t.location_address?.toLowerCase().includes(q)
      );
    }
    if (category !== 'All') txs = txs.filter(t => t.category === category);
    txs.sort((a, b) => {
      switch (sort) {
        case 'date-asc': return a.date.localeCompare(b.date);
        case 'amount-desc': return b.amount - a.amount;
        case 'amount-asc': return a.amount - b.amount;
        default: return b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at);
      }
    });
    return txs;
  }, [transactions, search, category, sort]);

  const totalFiltered = filtered.reduce((s, t) => s + t.amount, 0);

  if (!user) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="w-8 h-8 border-[3px] border-emerald-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="flex min-h-screen bg-gray-50">
      <SideNav user={user} onBudgetUpdate={b => setUser(u => u ? { ...u, monthly_budget: b } : u)} />

      <main className="flex-1 ml-56 p-8 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Transactions</h1>
            <p className="text-gray-500 text-sm mt-0.5">Your complete spending history</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => exportCSV(filtered)}
              className="inline-flex items-center gap-2 bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 font-medium text-sm px-4 py-2.5 rounded-xl transition-colors shadow-sm"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Export CSV
            </button>
            <button
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-sm px-4 py-2.5 rounded-xl transition-colors shadow-sm shadow-emerald-500/30"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              Add
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {/* Search */}
            <div className="relative sm:col-span-2 xl:col-span-1">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search store, category…"
                className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-gray-50"
              />
            </div>

            {/* Category */}
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
              className="text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-gray-50 text-gray-700"
            >
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>

            {/* Month */}
            <select
              value={month}
              onChange={e => setMonth(e.target.value)}
              className="text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-gray-50 text-gray-700"
            >
              {monthOptions().map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>

            {/* Sort */}
            <select
              value={sort}
              onChange={e => setSort(e.target.value as typeof sort)}
              className="text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-gray-50 text-gray-700"
            >
              <option value="date-desc">Newest first</option>
              <option value="date-asc">Oldest first</option>
              <option value="amount-desc">Highest amount</option>
              <option value="amount-asc">Lowest amount</option>
            </select>
          </div>
        </div>

        {/* Results summary */}
        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>{filtered.length} transaction{filtered.length !== 1 ? 's' : ''}</span>
          <span className="font-semibold text-gray-700">Total: ${totalFiltered.toFixed(2)}</span>
        </div>

        {/* Table */}
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-8 h-8 border-[3px] border-emerald-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-gray-100">
            <p className="text-gray-400 font-medium">No transactions found</p>
            <p className="text-gray-300 text-sm mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            {/* Table header */}
            <div className="grid grid-cols-[2fr_1.5fr_1fr_1fr_auto] gap-4 px-6 py-3 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-400 uppercase tracking-wide">
              <span>Store</span>
              <span>Category</span>
              <span>Date</span>
              <span className="text-right">Amount</span>
              <span />
            </div>

            <div className="divide-y divide-gray-50 max-h-[600px] overflow-y-auto">
              {filtered.map(tx => (
                <div key={tx.id}
                  className="grid grid-cols-[2fr_1.5fr_1fr_1fr_auto] gap-4 items-center px-6 py-3.5 hover:bg-gray-50/70 group">

                  {/* Store */}
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xl flex-shrink-0">{CATEGORY_EMOJI[tx.category] ?? '📌'}</span>
                    <div className="min-w-0">
                      <p className="text-gray-900 font-semibold text-sm truncate">{tx.store_name || 'Unknown'}</p>
                      {tx.location_address && (
                        <p className="text-gray-400 text-xs truncate">{tx.location_address}</p>
                      )}
                    </div>
                  </div>

                  {/* Category */}
                  <span className="text-sm text-gray-600 truncate">{tx.category}</span>

                  {/* Date */}
                  <span className="text-sm text-gray-500">
                    {new Date(tx.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>

                  {/* Amount */}
                  <span className="text-sm font-bold text-gray-900 text-right">${tx.amount.toFixed(2)}</span>

                  {/* Delete */}
                  <div className="w-16 flex justify-end">
                    {confirmDelete === tx.id ? (
                      <div className="flex gap-1">
                        <button onClick={() => handleDelete(tx.id)}
                          className="text-xs bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded-lg">Yes</button>
                        <button onClick={() => setConfirmDelete(null)}
                          className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-600 px-2 py-1 rounded-lg">No</button>
                      </div>
                    ) : (
                      <button onClick={() => setConfirmDelete(tx.id)}
                        className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-400 p-1.5 rounded-lg transition-opacity">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {showForm && (
        <TransactionForm
          onSave={tx => { setTransactions(p => [tx as Transaction, ...p]); setShowForm(false); }}
          onClose={() => setShowForm(false)}
        />
      )}
    </div>
  );
}
