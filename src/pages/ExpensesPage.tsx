import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Download } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EXPENSE_CATEGORIES, ExpenseCategory } from '../types/store';
import { exportToCSV, formatDate, formatINR, toInputDate } from '../utils/format';

export const ExpensesPage: React.FC = () => {
  const { db, addExpense, deleteExpense, notify } = useStore();

  const [categoryFilter, setCategoryFilter] = useState<'All' | ExpenseCategory>('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Quick Add Form
  const [date, setDate] = useState(toInputDate());
  const [category, setCategory] = useState<ExpenseCategory>('Shop Rent');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'UPI' | 'Bank Transfer'>('UPI');
  const [notes, setNotes] = useState('');

  const filteredExpenses = useMemo(() => {
    return db.expenses.filter((exp) => {
      if (categoryFilter !== 'All' && exp.category !== categoryFilter) return false;
      const d = new Date(exp.date).toISOString().slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    });
  }, [db.expenses, categoryFilter, fromDate, toDate]);

  const totalFiltered = filteredExpenses.reduce((s, e) => s + e.amount, 0);

  const categoryTotals = useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    for (const exp of filteredExpenses) {
      map.set(exp.category, (map.get(exp.category) || 0) + exp.amount);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filteredExpenses]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amount);
    if (!title.trim() || Number.isNaN(amt) || amt <= 0) {
      notify('Enter an expense description and valid amount', 'error');
      return;
    }
    addExpense({
      date: new Date(date).toISOString(),
      category,
      title: title.trim(),
      amount: amt,
      paymentMethod,
      notes: notes.trim(),
    });
    setTitle('');
    setAmount('');
    setNotes('');
  };

  const handleExport = () => {
    exportToCSV(
      `mr-deval-expenses-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Date', 'Category', 'Description', 'Payment Mode', 'Amount', 'Notes'],
      filteredExpenses.map((e) => [
        formatDate(e.date),
        e.category,
        e.title,
        e.paymentMethod,
        e.amount,
        e.notes,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Log New Expense Form */}
        <form
          onSubmit={handleAdd}
          className="xl:col-span-4 bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 space-y-4"
        >
          <div>
            <h2 className="font-display font-bold text-base">Log Shop Expense</h2>
            <p className="text-xs text-gray-500">
              Record rent, electricity, salaries, freight, packaging, or marketing
            </p>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Date *</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Expense Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Showroom Electricity Bill"
                className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Paid Via</label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as 'Cash' | 'UPI' | 'Bank Transfer')
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                >
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Receipt reference or vendor name"
                className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] text-[#111827] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Record Expense
          </button>
        </form>

        {/* Right: Filters, Breakdown & Expense Ledger */}
        <div className="xl:col-span-8 space-y-5">
          {/* Category Summary */}
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <div className="text-xs text-gray-500">Total Filtered Operating Expenses</div>
                <div className="font-mono text-2xl font-bold tabular-nums mt-0.5">
                  {formatINR(totalFiltered)}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                />
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                />
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as 'All' | ExpenseCategory)}
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                >
                  <option value="All">All Categories</option>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#111827] dark:bg-[#F5CC18] text-white dark:text-[#111827] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {categoryTotals.map(([cat, val]) => (
                <div
                  key={cat}
                  className="p-3 rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-100 dark:border-gray-800"
                >
                  <div className="text-[11px] text-gray-500 truncate">{cat}</div>
                  <div className="font-mono text-sm font-bold mt-0.5 tabular-nums">
                    {formatINR(val)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Expense Table */}
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-800 text-left text-xs text-gray-500">
                    <th className="py-3.5 px-5 font-medium">Date</th>
                    <th className="py-3.5 px-4 font-medium">Category</th>
                    <th className="py-3.5 px-4 font-medium">Description</th>
                    <th className="py-3.5 px-4 font-medium">Mode</th>
                    <th className="py-3.5 px-4 font-medium text-right">Amount</th>
                    <th className="py-3.5 px-5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-gray-400">
                        No expenses found for the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map((exp) => (
                      <tr key={exp.id}>
                        <td className="py-3 px-5 font-mono text-xs text-gray-500 whitespace-nowrap">
                          {formatDate(exp.date)}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                          {exp.category}
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-xs font-semibold">{exp.title}</div>
                          {exp.notes && <div className="text-[11px] text-gray-400">{exp.notes}</div>}
                        </td>
                        <td className="py-3 px-4 text-xs text-gray-500 whitespace-nowrap">
                          {exp.paymentMethod}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs font-bold tabular-nums whitespace-nowrap">
                          {formatINR(exp.amount)}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => deleteExpense(exp.id)}
                            aria-label="Delete expense"
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
