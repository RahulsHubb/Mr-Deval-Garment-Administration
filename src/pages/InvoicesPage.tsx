import React, { useMemo, useState } from 'react';
import {
  Search,
  Eye,
  Copy,
  MessageCircle,
  Download,
  FileDown,
  IndianRupee,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  buildWhatsAppInvoiceUrl,
  exportToCSV,
  formatDateTime,
  formatINR,
} from '../utils/format';
import { downloadInvoicePdf } from '../utils/invoicePdf';

export const InvoicesPage: React.FC = () => {
  const { db, openInvoicePreview, notify } = useStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Paid' | 'Partial' | 'Due' | 'Returned'>('All');
  const [billTypeFilter, setBillTypeFilter] = useState<'All' | 'GST' | 'Non-GST'>('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.invoices.filter((inv) => {
      if (statusFilter !== 'All' && inv.status !== statusFilter) return false;
      if (billTypeFilter === 'GST' && !inv.isGstBill) return false;
      if (billTypeFilter === 'Non-GST' && inv.isGstBill) return false;

      if (fromDate) {
        const d = new Date(inv.date).toISOString().slice(0, 10);
        if (d < fromDate) return false;
      }
      if (toDate) {
        const d = new Date(inv.date).toISOString().slice(0, 10);
        if (d > toDate) return false;
      }

      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.customerMobile.toLowerCase().includes(q)
      );
    });
  }, [db.invoices, search, statusFilter, billTypeFilter, fromDate, toDate]);

  const totals = useMemo(() => {
    return filteredInvoices.reduce(
      (acc, inv) => {
        acc.total += inv.grandTotal;
        acc.paid += inv.amountPaid;
        acc.due += inv.balanceDue;
        return acc;
      },
      { total: 0, paid: 0, due: 0 }
    );
  }, [filteredInvoices]);

  const handleExportCsv = () => {
    exportToCSV(
      `mr-deval-invoices-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Invoice No',
        'Date',
        'Customer Name',
        'Mobile',
        'Bill Type',
        'Items',
        'Taxable',
        'GST',
        'Grand Total',
        'Paid',
        'Balance Due',
        'Payment Mode',
        'Status',
      ],
      filteredInvoices.map((inv) => [
        inv.invoiceNumber,
        formatDateTime(inv.date),
        inv.customerName,
        inv.customerMobile,
        inv.isGstBill ? 'GST' : 'Non-GST',
        inv.items.reduce((s, i) => s + i.quantity, 0),
        inv.taxableTotal,
        inv.taxTotal,
        inv.grandTotal,
        inv.amountPaid,
        inv.balanceDue,
        inv.paymentMethod,
        inv.status,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500">Filtered Net Sales ({filteredInvoices.length} bills)</div>
          <div className="mt-1 font-mono text-xl font-bold text-[#111827] dark:text-white tabular-nums">
            {formatINR(totals.total)}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500">Amount Collected</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatINR(totals.paid)}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500">Pending Customer Balance</div>
          <div className="mt-1 font-mono text-xl font-bold text-red-600 dark:text-red-400 tabular-nums">
            {formatINR(totals.due)}
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice no., customer name, or mobile..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="From date"
            className="px-2.5 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="To date"
            className="px-2.5 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
          />
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'All' | 'Paid' | 'Partial' | 'Due' | 'Returned')
            }
            className="px-3 py-2 text-xs font-medium rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
          >
            <option value="All">All Status</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Due">Due</option>
            <option value="Returned">Returned</option>
          </select>
          <select
            value={billTypeFilter}
            onChange={(e) => setBillTypeFilter(e.target.value as 'All' | 'GST' | 'Non-GST')}
            className="px-3 py-2 text-xs font-medium rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
          >
            <option value="All">GST &amp; Non-GST</option>
            <option value="GST">GST Bills</option>
            <option value="Non-GST">Non-GST</option>
          </select>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111827] dark:bg-[#F5CC18] text-white dark:text-[#111827] text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-800 text-left text-xs text-gray-500 dark:text-gray-400">
                <th className="py-3.5 px-5 font-medium">Invoice No</th>
                <th className="py-3.5 px-4 font-medium">Date &amp; Time</th>
                <th className="py-3.5 px-4 font-medium">Customer</th>
                <th className="py-3.5 px-4 font-medium">Type &amp; Mode</th>
                <th className="py-3.5 px-4 font-medium text-right">Total</th>
                <th className="py-3.5 px-4 font-medium text-right">Balance Due</th>
                <th className="py-3.5 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-gray-400">
                    No invoices match your search criteria.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => (
                  <tr
                    key={inv.id}
                    className="hover:bg-gray-50 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="font-mono text-xs font-bold text-[#111827] dark:text-white">
                        {inv.invoiceNumber}
                      </div>
                      {inv.returnedAmount && inv.returnedAmount > 0 ? (
                        <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                          Return adjusted
                        </div>
                      ) : null}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-gray-500 dark:text-gray-400 font-mono whitespace-nowrap">
                      {formatDateTime(inv.date)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#111827] dark:text-white text-xs sm:text-sm">
                        {inv.customerName}
                      </div>
                      <div className="text-xs text-gray-400 font-mono">
                        {inv.customerMobile || 'Walk-in'} ·{' '}
                        {inv.items.reduce((s, i) => s + i.quantity, 0)} pcs
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      <span className="font-medium text-gray-700 dark:text-gray-300">
                        {inv.isGstBill ? 'GST' : 'Non-GST'}
                      </span>
                      <span className="text-gray-400"> · </span>
                      <span className="text-gray-600 dark:text-gray-400">{inv.paymentMethod}</span>
                      <span className="text-gray-400"> · </span>
                      <span
                        className={
                          inv.status === 'Paid'
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : inv.status === 'Returned'
                            ? 'text-gray-500 dark:text-gray-400 font-semibold'
                            : inv.status === 'Partial'
                            ? 'text-amber-600 dark:text-amber-400 font-semibold'
                            : 'text-red-600 dark:text-red-400 font-semibold'
                        }
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-[#111827] dark:text-white tabular-nums whitespace-nowrap">
                      {formatINR(inv.grandTotal)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                      {inv.balanceDue > 0 ? (
                        <span className="text-red-600 dark:text-red-400">
                          {formatINR(inv.balanceDue)}
                        </span>
                      ) : (
                        <span className="text-gray-400">₹0</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openInvoicePreview(inv.id, false)}
                          title="Preview Invoice"
                          className="p-1.5 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            downloadInvoicePdf(inv, db.settings, false);
                            notify(`Downloaded ${inv.invoiceNumber}.pdf`);
                          }}
                          title="Download PDF"
                          className="p-1.5 rounded-lg text-[#111827] dark:text-[#F5CC18] hover:bg-[#F5CC18] hover:text-[#111827] transition-colors cursor-pointer"
                        >
                          <FileDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            downloadInvoicePdf(inv, db.settings, true);
                            notify(`Downloaded ${inv.invoiceNumber}-DUPLICATE.pdf`);
                          }}
                          title="Download Duplicate Copy PDF"
                          className="p-1.5 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <a
                          href={buildWhatsAppInvoiceUrl(inv, db.settings)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Share via WhatsApp"
                          className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                        {inv.balanceDue > 0 && (
                          <button
                            type="button"
                            onClick={() => openInvoicePreview(inv.id, false)}
                            title="Collect Due"
                            className="p-1.5 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50 transition-colors cursor-pointer"
                          >
                            <IndianRupee className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
