'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import SideNav from '@/components/SideNav';
import BudgetOverview from '@/components/BudgetOverview';
import SpendingMap from '@/components/SpendingMap';
import SpendingPieChart from '@/components/SpendingPieChart';
import TransactionList from '@/components/TransactionList';
import TransactionForm from '@/components/TransactionForm';
import Link from 'next/link';

interface User { id: number; email: string; name: string; monthly_budget: number; }
interface BudgetData {
  monthly_budget: number; total_spent: number; remaining: number;
  percentage_used: number; category_breakdown: { category: string; total: number; count: number }[]; month: string;
}
interface Transaction {
  id: number; amount: number; category: string; date: string;
  store_name: string | null; location_address: string | null;
  latitude: number | null; longitude: number | null; notes: string | null; created_at: string;
}

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [budget, setBudget] = useState<BudgetData | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);

  const currentMonth = new Date().toISOString().slice(0, 7);

  const fetchBudget = useCallback(async () => {
    const res = await fetch(`/api/budget?month=${currentMonth}`);
    if (res.ok) setBudget(await res.json());
  }, [currentMonth]);

  const fetchTransactions = useCallback(async () => {
    const res = await fetch(`/api/transactions?month=${currentMonth}`);
    if (res.ok) setTransactions((await res.json()).transactions);
  }, [currentMonth]);

  useEffect(() => {
    async function init() {
      const res = await fetch('/api/auth/me');
      if (!res.ok) { router.push('/login'); return; }
      setUser((await res.json()).user);
      await Promise.all([fetchBudget(), fetchTransactions()]);
      setLoading(false);
    }
    init();
  }, [router, fetchBudget, fetchTransactions]);

  if (loading) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="w-8 h-8 border-[3px] border-emerald-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
  if (!user) return null;

  const greeting = () => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  };

  return (
    <div className="flex min-h-screen bg-gray-50">
      <SideNav
        user={user}
        onBudgetUpdate={b => { setUser(u => u ? { ...u, monthly_budget: b } : u); fetchBudget(); }}
      />

      <main className="flex-1 ml-56 p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{greeting()}, {user.name.split(' ')[0]}!</h1>
            <p className="text-gray-500 text-sm mt-0.5">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold px-5 py-2.5 rounded-xl transition-colors shadow-sm shadow-emerald-500/30"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Add Transaction
          </button>
        </div>

        {/* Budget bars + pie chart side by side */}
        {budget && (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2">
              <BudgetOverview data={{ ...budget, category_breakdown: [] }} />
            </div>
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-1">By Category</h2>
              <SpendingPieChart data={budget.category_breakdown} totalSpent={budget.total_spent} />
            </div>
          </div>
        )}

        {/* Map */}
        <SpendingMap transactions={transactions} />

        {/* Recent transactions — capped at 8, link to full list */}
        <div>
          <TransactionList
            transactions={transactions.slice(0, 8)}
            onDelete={id => { setTransactions(p => p.filter(t => t.id !== id)); fetchBudget(); }}
          />
          {transactions.length > 8 && (
            <div className="mt-3 text-center">
              <Link href="/transactions" className="text-emerald-600 hover:text-emerald-700 text-sm font-medium">
                View all {transactions.length} transactions →
              </Link>
            </div>
          )}
        </div>
      </main>

      {showForm && (
        <TransactionForm
          onSave={tx => { setTransactions(p => [tx as Transaction, ...p]); fetchBudget(); setShowForm(false); }}
          onClose={() => setShowForm(false)}
        />
      )}
    </div>
  );
}
