'use client';

import { useState, useRef } from 'react';

const CATEGORIES = [
  'Food & Dining',
  'Transportation',
  'Entertainment',
  'Shopping',
  'Utilities',
  'Healthcare',
  'Housing',
  'Education',
  'Travel',
  'Other',
];

interface FormData {
  amount: string;
  category: string;
  date: string;
  store_name: string;
  location_address: string;
  notes: string;
}

interface TransactionFormProps {
  onSave: (tx: object) => void;
  onClose: () => void;
}


function extractFromText(text: string) {
  // Find all dollar amounts
  const amounts = [...text.matchAll(/\$?\s*(\d{1,4}[.,]\d{2})/g)].map(m =>
    parseFloat(m[1].replace(',', '.'))
  );
  // "TOTAL" labeled amount or the largest
  const totalMatch = text.match(/(?:total|amount\s*due|balance|subtotal)\s*:?\s*\$?\s*(\d{1,4}[.,]\d{2})/i);
  const amount = totalMatch
    ? parseFloat(totalMatch[1].replace(',', '.'))
    : amounts.length > 0 ? Math.max(...amounts) : null;

  // Date patterns
  const dateMatch =
    text.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/) ||
    text.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/) ||
    text.match(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\.?\s+(\d{1,2}),?\s+(\d{4})/i);

  let date = '';
  if (dateMatch) {
    if (/\d{4}/.test(dateMatch[1]) && dateMatch[1].length === 4) {
      // YYYY-MM-DD
      date = `${dateMatch[1]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[3].padStart(2, '0')}`;
    } else if (dateMatch[0].match(/[a-z]/i)) {
      // Month name
      const months: Record<string, string> = {
        jan:'01',feb:'02',mar:'03',apr:'04',may:'05',jun:'06',
        jul:'07',aug:'08',sep:'09',oct:'10',nov:'11',dec:'12'
      };
      const monthKey = dateMatch[1].toLowerCase().slice(0, 3);
      date = `${dateMatch[3]}-${months[monthKey]}-${dateMatch[2].padStart(2, '0')}`;
    } else {
      // MM/DD/YYYY
      date = `${dateMatch[3]}-${dateMatch[1].padStart(2, '0')}-${dateMatch[2].padStart(2, '0')}`;
    }
  }

  // Store name — first meaningful line
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 2 && /[a-zA-Z]/.test(l));
  const storeName = lines[0] || '';

  return {
    amount: amount ? String(amount.toFixed(2)) : '',
    date,
    storeName,
  };
}

export default function TransactionForm({ onSave, onClose }: TransactionFormProps) {
  const today = new Date().toISOString().split('T')[0];
  const [tab, setTab] = useState<'manual' | 'scan'>('manual');
  const [form, setForm] = useState<FormData>({
    amount: '',
    category: 'Food & Dining',
    date: today,
    store_name: '',
    location_address: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // OCR state
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [receiptData, setReceiptData] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  function setField(key: keyof FormData, val: string) {
    setForm(f => ({ ...f, [key]: val }));
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = ev => {
      const dataUrl = ev.target?.result as string;
      setReceiptPreview(dataUrl);
      setReceiptData(dataUrl);
    };
    reader.readAsDataURL(file);
    setScanResult('');
  }

  async function handleScan() {
    if (!receiptPreview) return;
    setScanning(true);
    setScanResult('');
    try {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng', 1, {
        logger: () => {},
      });
      const { data: { text } } = await worker.recognize(receiptPreview);
      await worker.terminate();

      const extracted = extractFromText(text);
      if (extracted.amount) setField('amount', extracted.amount);
      if (extracted.date) setField('date', extracted.date);
      if (extracted.storeName && !form.store_name) setField('store_name', extracted.storeName);

      const found = [];
      if (extracted.amount) found.push(`Amount: $${extracted.amount}`);
      if (extracted.date) found.push(`Date: ${extracted.date}`);
      if (extracted.storeName) found.push(`Store: ${extracted.storeName}`);
      setScanResult(found.length > 0 ? found.join(' · ') : 'Scanned — no data auto-detected, check raw text');

      setTab('manual');
    } catch (err) {
      console.error('OCR error:', err);
      setScanResult('Scan failed. Please enter details manually.');
    } finally {
      setScanning(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.amount || !form.date) { setError('Amount and date are required'); return; }
    setError('');
    setSaving(true);

    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        amount: parseFloat(form.amount),
        receipt_data: receiptData,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      onSave(data.transaction);
    } else {
      const data = await res.json();
      setError(data.error || 'Failed to save');
    }
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[1100] p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">Add Transaction</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-6 pt-4">
          <button
            onClick={() => setTab('manual')}
            className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
              tab === 'manual'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Manual Entry
          </button>
          <button
            onClick={() => setTab('scan')}
            className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2 ${
              tab === 'scan'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            Scan Receipt
          </button>
        </div>

        <div className="px-6 pb-6">
          {/* Scan Receipt Tab */}
          {tab === 'scan' && (
            <div className="mt-4 space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-emerald-200 hover:border-emerald-400 rounded-xl p-6 text-center cursor-pointer transition-colors group"
              >
                {receiptPreview ? (
                  <img src={receiptPreview} alt="Receipt" className="max-h-48 mx-auto rounded-lg object-contain" />
                ) : (
                  <>
                    <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center mx-auto mb-3 group-hover:bg-emerald-100 transition-colors">
                      <svg className="w-6 h-6 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <p className="text-gray-600 font-medium text-sm">Upload Receipt or Take Photo</p>
                    <p className="text-gray-400 text-xs mt-1">JPG, PNG, HEIC supported</p>
                  </>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
              {receiptPreview && (
                <div className="space-y-2">
                  <button
                    onClick={handleScan}
                    disabled={scanning}
                    className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
                  >
                    {scanning ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Scanning with AI…
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" />
                        </svg>
                        Extract Data from Receipt
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => { setReceiptPreview(null); setReceiptData(null); setScanResult(''); }}
                    className="w-full text-gray-400 hover:text-gray-600 text-sm py-2"
                  >
                    Remove image
                  </button>
                </div>
              )}
              {scanResult && (
                <div className={`p-3 rounded-xl text-sm ${scanResult.includes('failed') ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'}`}>
                  {scanResult.includes('failed') ? '⚠️' : '✓'} {scanResult}
                </div>
              )}
              {receiptPreview && !scanning && (
                <p className="text-center text-gray-400 text-xs">After scanning, review the populated fields in Manual Entry</p>
              )}
            </div>
          )}

          {/* Manual Entry Tab */}
          {tab === 'manual' && (
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {error && (
                <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-red-600 text-sm">{error}</div>
              )}
              {scanResult && !scanResult.includes('failed') && (
                <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-emerald-700 text-sm">
                  ✓ {scanResult}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Amount ($) <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium">$</span>
                    <input
                      type="number"
                      required
                      min="0.01"
                      step="0.01"
                      value={form.amount}
                      onChange={e => setField('amount', e.target.value)}
                      className="w-full border border-gray-200 rounded-xl pl-7 pr-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                      placeholder="0.00"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Category</label>
                  <select
                    value={form.category}
                    onChange={e => setField('category', e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent bg-white"
                  >
                    {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Date <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={e => setField('date', e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Store / Merchant Name</label>
                <input
                  type="text"
                  value={form.store_name}
                  onChange={e => setField('store_name', e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  placeholder="e.g. Whole Foods Market"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Location / Address
                  <span className="ml-1 text-gray-400 font-normal text-xs">— pins this on the map</span>
                </label>
                <input
                  type="text"
                  value={form.location_address}
                  onChange={e => setField('location_address', e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  placeholder="e.g. 1234 Main St, New York, NY"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Notes (optional)</label>
                <textarea
                  value={form.notes}
                  onChange={e => setField('notes', e.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent resize-none"
                  placeholder="Any additional notes…"
                />
              </div>

              {receiptData && (
                <div className="flex items-center gap-2 text-sm text-emerald-600 bg-emerald-50 rounded-xl px-3 py-2">
                  <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Receipt image attached
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold py-3 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2 shadow-sm shadow-emerald-500/30"
                >
                  {saving ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Saving…
                    </>
                  ) : 'Save Transaction'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
