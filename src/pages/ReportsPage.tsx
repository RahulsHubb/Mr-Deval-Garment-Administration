import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { exportToCSV, formatDate, formatINR } from '../utils/format';

type ReportTab = 'sales' | 'pnl' | 'tax' | 'outstanding' | 'expenses';

export const ReportsPage: React.FC = () => {
  const { db, openInvoicePreview } = useStore();
  const [activeReport, setActiveReport] = useState<ReportTab>('sales');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const applyPreset = (preset: 'all' | '30d' | 'month' | 'year') => {
    const now = new Date();
    const toStr = now.toISOString().slice(0, 10);
    if (preset === 'all') {
      setFromDate('');
      setToDate('');
    } else if (preset === '30d') {
      const d = new Date(now);
      d.setDate(now.getDate() - 30);
      setFromDate(d.toISOString().slice(0, 10));
      setToDate(toStr);
    } else if (preset === 'month') {
      const d = new Date(now.getFullYear(), now.getMonth(), 1);
      setFromDate(d.toISOString().slice(0, 10));
      setToDate(toStr);
    } else {
      const d = new Date(now.getFullYear(), 0, 1);
      setFromDate(d.toISOString().slice(0, 10));
      setToDate(toStr);
    }
  };

  const inRange = (iso: string) => {
    const d = new Date(iso).toISOString().slice(0, 10);
    if (fromDate && d < fromDate) return false;
    if (toDate && d > toDate) return false;
    return true;
  };

  const filteredInvoices = useMemo(
    () => db.invoices.filter((i) => inRange(i.date)),
    [db.invoices, fromDate, toDate]
  );

  const filteredExpenses = useMemo(
    () => db.expenses.filter((e) => inRange(e.date)),
    [db.expenses, fromDate, toDate]
  );

  const analytics = useMemo(() => {
    let grossRevenue = 0;
    let totalCogs = 0;
    let cashTotal = 0;
    let upiTotal = 0;
    let cardTotal = 0;
    let gstBillCount = 0;
    let gstRevenue = 0;
    let gstTaxable = 0;
    let cgstTotal = 0;
    let sgstTotal = 0;
    let nonGstBillCount = 0;
    let nonGstRevenue = 0;

    const slabMap = new Map<number, { rate: number; taxable: number; cgst: number; sgst: number; total: number }>();

    for (const inv of filteredInvoices) {
      grossRevenue += inv.grandTotal;
      cashTotal += inv.paymentBreakdown.cash;
      upiTotal += inv.paymentBreakdown.upi;
      cardTotal += inv.paymentBreakdown.card;

      if (inv.isGstBill) {
        gstBillCount += 1;
        gstRevenue += inv.grandTotal;
        gstTaxable += inv.taxableTotal;
        cgstTotal += inv.cgstTotal;
        sgstTotal += inv.sgstTotal;
      } else {
        nonGstBillCount += 1;
        nonGstRevenue += inv.grandTotal;
      }

      for (const item of inv.items) {
        totalCogs += item.purchaseCost * item.quantity;
        if (inv.isGstBill) {
          const cur = slabMap.get(item.gstRate) || {
            rate: item.gstRate,
            taxable: 0,
            cgst: 0,
            sgst: 0,
            total: 0,
          };
          cur.taxable += item.taxableAmount;
          cur.cgst += item.cgstAmount;
          cur.sgst += item.sgstAmount;
          cur.total += item.lineTotal;
          slabMap.set(item.gstRate, cur);
        }
      }
    }

    const totalExpenses = filteredExpenses.reduce((s, e) => s + e.amount, 0);
    const grossProfit = grossRevenue - totalCogs;
    const netProfit = grossProfit - totalExpenses;
    const grossMarginPct = grossRevenue > 0 ? (grossProfit / grossRevenue) * 100 : 0;
    const netMarginPct = grossRevenue > 0 ? (netProfit / grossRevenue) * 100 : 0;

    const expenseByCat = new Map<string, number>();
    for (const e of filteredExpenses) {
      expenseByCat.set(e.category, (expenseByCat.get(e.category) || 0) + e.amount);
    }

    const customerDues = db.invoices.filter((i) => i.balanceDue > 0);
    const supplierDues = db.purchases.filter((p) => p.balanceDue > 0);

    return {
      grossRevenue,
      totalCogs,
      grossProfit,
      totalExpenses,
      netProfit,
      grossMarginPct,
      netMarginPct,
      cashTotal,
      upiTotal,
      cardTotal,
      gstBillCount,
      gstRevenue,
      gstTaxable,
      cgstTotal,
      sgstTotal,
      nonGstBillCount,
      nonGstRevenue,
      gstSlabs: Array.from(slabMap.values()).sort((a, b) => a.rate - b.rate),
      expenseByCat: Array.from(expenseByCat.entries()).sort((a, b) => b[1] - a[1]),
      customerDues,
      supplierDues,
      totalCustDue: customerDues.reduce((s, i) => s + i.balanceDue, 0),
      totalSupDue: supplierDues.reduce((s, p) => s + p.balanceDue, 0),
    };
  }, [filteredInvoices, filteredExpenses, db.invoices, db.purchases]);

  const handleExportCurrent = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (activeReport === 'sales') {
      exportToCSV(
        `mr-deval-sales-report-${stamp}.csv`,
        ['Invoice No', 'Date', 'Customer', 'Bill Type', 'Payment Mode', 'Total', 'Paid', 'Due'],
        filteredInvoices.map((i) => [
          i.invoiceNumber,
          formatDate(i.date),
          i.customerName,
          i.isGstBill ? 'GST' : 'Non-GST',
          i.paymentMethod,
          i.grandTotal,
          i.amountPaid,
          i.balanceDue,
        ])
      );
    } else if (activeReport === 'pnl') {
      exportToCSV(
        `mr-deval-pnl-report-${stamp}.csv`,
        ['Metric', 'Amount (INR)'],
        [
          ['Gross Sales Revenue', analytics.grossRevenue],
          ['Cost of Goods Sold (COGS)', analytics.totalCogs],
          ['Gross Profit', analytics.grossProfit],
          ['Gross Margin %', `${analytics.grossMarginPct.toFixed(1)}%`],
          ['Operating Expenses', analytics.totalExpenses],
          ['Net Profit', analytics.netProfit],
          ['Net Margin %', `${analytics.netMarginPct.toFixed(1)}%`],
        ]
      );
    } else if (activeReport === 'tax') {
      exportToCSV(
        `mr-deval-tax-summary-${stamp}.csv`,
        ['GST Slab %', 'Taxable Amount', 'CGST', 'SGST', 'Total Inclusive'],
        analytics.gstSlabs.map((s) => [
          `${s.rate}%`,
          s.taxable.toFixed(2),
          s.cgst.toFixed(2),
          s.sgst.toFixed(2),
          s.total.toFixed(2),
        ])
      );
    } else if (activeReport === 'outstanding') {
      exportToCSV(
        `mr-deval-outstanding-${stamp}.csv`,
        ['Type', 'Reference', 'Party', 'Date', 'Total Amount', 'Balance Due'],
        [
          ...analytics.customerDues.map((i) => [
            'Customer Receivable',
            i.invoiceNumber,
            i.customerName,
            formatDate(i.date),
            i.grandTotal,
            i.balanceDue,
          ]),
          ...analytics.supplierDues.map((p) => [
            'Supplier Payable',
            p.billNumber,
            p.supplierName,
            formatDate(p.date),
            p.totalAmount,
            p.balanceDue,
          ]),
        ]
      );
    } else {
      exportToCSV(
        `mr-deval-expense-report-${stamp}.csv`,
        ['Date', 'Category', 'Title', 'Payment Mode', 'Amount'],
        filteredExpenses.map((e) => [
          formatDate(e.date),
          e.category,
          e.title,
          e.paymentMethod,
          e.amount,
        ])
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Report Navigation & Date Filter */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-xl bg-gray-100 dark:bg-[#0B0F19] overflow-x-auto">
            {(
              [
                { id: 'sales', label: 'Sales' },
                { id: 'pnl', label: 'Profit & Loss' },
                { id: 'tax', label: 'Tax (GST / Non-GST)' },
                { id: 'outstanding', label: 'Outstanding Balances' },
                { id: 'expenses', label: 'Expenses' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveReport(t.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  activeReport === t.id
                    ? 'bg-[#F5CC18] text-[#111827]'
                    : 'text-gray-600 dark:text-gray-400 hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCurrent}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111827] dark:bg-[#F5CC18] text-white dark:text-[#111827] text-xs font-bold whitespace-nowrap cursor-pointer self-start lg:self-auto"
          >
            <Download className="w-3.5 h-3.5" />
            Export Report CSV
          </button>
        </div>

        {activeReport !== 'outstanding' && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100 dark:border-gray-800 text-xs">
            <span className="text-gray-500 font-medium mr-1">Period:</span>
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: '30d', label: 'Last 30 Days' },
                { id: 'month', label: 'This Month' },
                { id: 'year', label: 'This Year' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className="px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-[#0B0F19] hover:bg-gray-200 dark:hover:bg-gray-800 font-medium cursor-pointer"
              >
                {p.label}
              </button>
            ))}
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="ml-auto px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
            />
            <span className="text-gray-400">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
            />
          </div>
        )}
      </div>

      {/* 1. Sales Report */}
      {activeReport === 'sales' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
              <div className="text-xs text-gray-500">Total Sales ({filteredInvoices.length} bills)</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums">
                {formatINR(analytics.grossRevenue)}
              </div>
            </div>
            <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
              <div className="text-xs text-gray-500">Cash Collected</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums">
                {formatINR(analytics.cashTotal)}
              </div>
            </div>
            <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
              <div className="text-xs text-gray-500">UPI Collected</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums">
                {formatINR(analytics.upiTotal)}
              </div>
            </div>
            <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
              <div className="text-xs text-gray-500">Card Collected</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums">
                {formatINR(analytics.cardTotal)}
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-800 text-left text-xs text-gray-500">
                    <th className="py-3 px-5 font-medium">Invoice</th>
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Customer</th>
                    <th className="py-3 px-4 font-medium">Mode</th>
                    <th className="py-3 px-4 font-medium text-right">Total</th>
                    <th className="py-3 px-5 font-medium text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {filteredInvoices.map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => openInvoicePreview(inv.id)}
                      className="hover:bg-gray-50 dark:hover:bg-white/[0.02] cursor-pointer"
                    >
                      <td className="py-3 px-5 font-mono text-xs font-bold">{inv.invoiceNumber}</td>
                      <td className="py-3 px-4 font-mono text-xs text-gray-500">
                        {formatDate(inv.date)}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium">{inv.customerName}</td>
                      <td className="py-3 px-4 text-xs text-gray-500">
                        {inv.paymentMethod} · {inv.isGstBill ? 'GST' : 'Non-GST'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-bold tabular-nums">
                        {formatINR(inv.grandTotal)}
                      </td>
                      <td className="py-3 px-5 text-right font-mono text-xs tabular-nums">
                        {inv.balanceDue > 0 ? (
                          <span className="text-red-500 font-semibold">
                            {formatINR(inv.balanceDue)}
                          </span>
                        ) : (
                          <span className="text-gray-400">₹0</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. Profit & Loss Report */}
      {activeReport === 'pnl' && (
        <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-6 max-w-3xl space-y-5">
          <div>
            <h2 className="font-display font-bold text-lg">Profit &amp; Loss Statement</h2>
            <p className="text-xs text-gray-500">
              Calculated from billed sales, garment purchase costs (COGS), and shop expenses
            </p>
          </div>

          <div className="divide-y divide-gray-100 dark:divide-gray-800 font-mono text-sm">
            <div className="py-3 flex justify-between">
              <span className="font-sans font-medium text-gray-700 dark:text-gray-300">
                Total Sales Revenue
              </span>
              <span className="font-bold tabular-nums">{formatINR(analytics.grossRevenue)}</span>
            </div>
            <div className="py-3 flex justify-between text-gray-500">
              <span className="font-sans">Less: Cost of Goods Sold (COGS)</span>
              <span className="tabular-nums">-{formatINR(analytics.totalCogs)}</span>
            </div>
            <div className="py-3.5 flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
              <span className="font-sans">
                Gross Profit ({analytics.grossMarginPct.toFixed(1)}% margin)
              </span>
              <span className="tabular-nums">{formatINR(analytics.grossProfit)}</span>
            </div>
            <div className="py-3 flex justify-between text-gray-500">
              <span className="font-sans">Less: Operating Expenses</span>
              <span className="tabular-nums">-{formatINR(analytics.totalExpenses)}</span>
            </div>
            <div className="py-4 flex justify-between text-lg font-extrabold">
              <span className="font-display">
                Net Profit ({analytics.netMarginPct.toFixed(1)}% margin)
              </span>
              <span
                className={`tabular-nums ${
                  analytics.netProfit >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatINR(analytics.netProfit)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 3. Tax Summary (GST vs Non-GST) */}
      {activeReport === 'tax' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 space-y-2">
              <div className="text-xs font-semibold text-gray-500">
                GST Tax Invoices ({analytics.gstBillCount} bills)
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums">
                {formatINR(analytics.gstRevenue)}
              </div>
              <div className="pt-2 border-t border-gray-100 dark:border-gray-800 font-mono text-xs text-gray-500 space-y-1">
                <div className="flex justify-between">
                  <span>Taxable Value:</span>
                  <span>{formatINR(analytics.gstTaxable, true)}</span>
                </div>
                <div className="flex justify-between">
                  <span>CGST Collected:</span>
                  <span>{formatINR(analytics.cgstTotal, true)}</span>
                </div>
                <div className="flex justify-between">
                  <span>SGST Collected:</span>
                  <span>{formatINR(analytics.sgstTotal, true)}</span>
                </div>
                <div className="flex justify-between font-bold text-[#111827] dark:text-white pt-1">
                  <span>Total GST Liability:</span>
                  <span>{formatINR(analytics.cgstTotal + analytics.sgstTotal, true)}</span>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 space-y-2">
              <div className="text-xs font-semibold text-gray-500">
                Non-GST Retail Receipts ({analytics.nonGstBillCount} bills)
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums">
                {formatINR(analytics.nonGstRevenue)}
              </div>
              <p className="text-xs text-gray-400 pt-2">
                Receipts generated while Non-GST mode was active. No CGST/SGST applied or displayed.
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 font-display font-bold text-sm">
              GST Rate Slab Breakdown
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-800 text-left text-xs text-gray-500">
                    <th className="py-3 px-5 font-medium">GST Slab</th>
                    <th className="py-3 px-4 font-medium text-right">Taxable Value</th>
                    <th className="py-3 px-4 font-medium text-right">CGST</th>
                    <th className="py-3 px-4 font-medium text-right">SGST</th>
                    <th className="py-3 px-5 font-medium text-right">Invoice Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800 font-mono text-xs">
                  {analytics.gstSlabs.map((slab) => (
                    <tr key={slab.rate}>
                      <td className="py-3 px-5 font-bold">{slab.rate}% GST</td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {formatINR(slab.taxable, true)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {formatINR(slab.cgst, true)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {formatINR(slab.sgst, true)}
                      </td>
                      <td className="py-3 px-5 text-right font-bold tabular-nums">
                        {formatINR(slab.total, true)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. Outstanding Payments */}
      {activeReport === 'outstanding' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">Customer Receivables</h3>
              <span className="font-mono text-sm font-bold text-red-600 dark:text-red-400">
                {formatINR(analytics.totalCustDue)}
              </span>
            </div>
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {analytics.customerDues.length === 0 ? (
                <div className="p-8 text-center text-xs text-gray-400">
                  No pending customer balances.
                </div>
              ) : (
                analytics.customerDues.map((inv) => (
                  <div
                    key={inv.id}
                    onClick={() => openInvoicePreview(inv.id)}
                    className="p-4 flex items-center justify-between gap-3 hover:bg-gray-50 dark:hover:bg-white/[0.02] cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-bold">{inv.customerName}</div>
                      <div className="text-[11px] font-mono text-gray-400">
                        {inv.invoiceNumber} · {formatDate(inv.date)} · {inv.customerMobile}
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="text-xs font-bold text-red-600 dark:text-red-400">
                        Due {formatINR(inv.balanceDue)}
                      </div>
                      <div className="text-[11px] text-gray-400">
                        of {formatINR(inv.grandTotal)}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">Supplier Payables</h3>
              <span className="font-mono text-sm font-bold text-amber-600 dark:text-amber-400">
                {formatINR(analytics.totalSupDue)}
              </span>
            </div>
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {analytics.supplierDues.length === 0 ? (
                <div className="p-8 text-center text-xs text-gray-400">
                  All supplier bills settled.
                </div>
              ) : (
                analytics.supplierDues.map((bill) => (
                  <div key={bill.id} className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold">{bill.supplierName}</div>
                      <div className="text-[11px] font-mono text-gray-400">
                        {bill.billNumber} · {formatDate(bill.date)}
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="text-xs font-bold text-amber-600 dark:text-amber-400">
                        Due {formatINR(bill.balanceDue)}
                      </div>
                      <div className="text-[11px] text-gray-400">
                        of {formatINR(bill.totalAmount)}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. Expense Report */}
      {activeReport === 'expenses' && (
        <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base">Expenses by Category</h2>
            <span className="font-mono text-lg font-bold tabular-nums">
              {formatINR(analytics.totalExpenses)}
            </span>
          </div>
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {analytics.expenseByCat.map(([cat, amt]) => {
              const pct =
                analytics.totalExpenses > 0 ? (amt / analytics.totalExpenses) * 100 : 0;
              return (
                <div key={cat} className="py-3 flex items-center justify-between gap-4 text-xs">
                  <div className="flex-1">
                    <div className="flex justify-between mb-1">
                      <span className="font-semibold">{cat}</span>
                      <span className="font-mono font-bold tabular-nums">
                        {formatINR(amt)} ({pct.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                      <div
                        className="h-full bg-[#F5CC18] rounded-full"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
