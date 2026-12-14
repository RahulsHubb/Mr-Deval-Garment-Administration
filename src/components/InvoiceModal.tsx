import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Download,
  Printer,
  Copy,
  MessageCircle,
  CheckCircle2,
  IndianRupee,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  buildWhatsAppInvoiceUrl,
  formatDateTime,
  formatINR,
} from '../utils/format';
import { downloadInvoicePdf } from '../utils/invoicePdf';

export const InvoiceModal: React.FC = () => {
  const {
    db,
    previewInvoice,
    previewDuplicate,
    closeInvoicePreview,
    collectInvoicePayment,
    notify,
  } = useStore();

  const [isDuplicate, setIsDuplicate] = useState(previewDuplicate);
  const [showCollectDue, setShowCollectDue] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'cash' | 'upi' | 'card'>('upi');

  React.useEffect(() => {
    setIsDuplicate(previewDuplicate);
    setShowCollectDue(false);
    if (previewInvoice) {
      setPayAmount(String(previewInvoice.balanceDue));
    }
  }, [previewInvoice, previewDuplicate]);

  if (!previewInvoice) return null;

  const { settings } = db;
  const waUrl = buildWhatsAppInvoiceUrl(previewInvoice, settings);
  const showGst = previewInvoice.isGstBill;

  const handleDownloadPdf = (duplicateFlag = false) => {
    setIsDuplicate(duplicateFlag);
    downloadInvoicePdf(previewInvoice, settings, duplicateFlag);
    notify(
      duplicateFlag
        ? `Downloaded ${previewInvoice.invoiceNumber}-DUPLICATE.pdf`
        : `Downloaded ${previewInvoice.invoiceNumber}.pdf`
    );
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCollectDue = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(payAmount);
    if (Number.isNaN(amt) || amt <= 0) return;
    collectInvoicePayment(previewInvoice.id, amt, payMode);
    setShowCollectDue(false);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/65 backdrop-blur-xs overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 12 }}
          transition={{ duration: 0.18 }}
          className="bg-white dark:bg-[#111827] w-full max-w-4xl rounded-2xl border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden my-auto max-h-[94vh] flex flex-col"
        >
          {/* Action Toolbar (Hidden in Print) */}
          <div className="no-print px-5 py-3.5 bg-[#111827] text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <span className="font-mono text-sm font-bold text-[#F5CC18]">
                {previewInvoice.invoiceNumber}
              </span>
              <span className="text-xs text-gray-400">
                {showGst ? 'GST Tax Invoice' : 'Non-GST Retail Receipt'}
              </span>
              {isDuplicate && (
                <span className="text-xs font-semibold text-amber-300">
                  · Duplicate Copy
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {previewInvoice.balanceDue > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCollectDue((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <IndianRupee className="w-3.5 h-3.5" />
                  Collect Due ({formatINR(previewInvoice.balanceDue)})
                </button>
              )}

              <button
                type="button"
                onClick={() => handleDownloadPdf(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#F5CC18] hover:bg-[#E0B80C] text-[#111827] text-xs font-bold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF
              </button>

              <button
                type="button"
                onClick={() => handleDownloadPdf(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Duplicate PDF
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>

              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-[#111827] text-xs font-bold transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Share via WhatsApp
              </a>

              <button
                type="button"
                onClick={closeInvoicePreview}
                aria-label="Close invoice preview"
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Inline Due Collection Strip */}
          {showCollectDue && previewInvoice.balanceDue > 0 && (
            <form
              onSubmit={handleCollectDue}
              className="no-print px-5 py-3 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-900 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="text-xs font-medium text-emerald-900 dark:text-emerald-200">
                Record pending balance payment for{' '}
                <strong className="font-mono">{previewInvoice.invoiceNumber}</strong>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={previewInvoice.balanceDue}
                  step="any"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-28 px-2.5 py-1.5 text-xs font-mono rounded-lg bg-white dark:bg-[#0B0F19] border border-emerald-300 dark:border-emerald-700 text-[#111827] dark:text-white"
                  required
                />
                <select
                  value={payMode}
                  onChange={(e) => setPayMode(e.target.value as 'cash' | 'upi' | 'card')}
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#0B0F19] border border-emerald-300 dark:border-emerald-700 text-[#111827] dark:text-white"
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Save Payment
                </button>
              </div>
            </form>
          )}

          {/* Printable Branded Invoice Sheet (Always crisp white paper style) */}
          <div className="overflow-y-auto p-4 sm:p-8 bg-gray-100 dark:bg-[#0B0F19]">
            <div
              id="printable-invoice-sheet"
              className="bg-white text-[#111827] rounded-xl border border-gray-200 p-6 sm:p-8 max-w-3xl mx-auto shadow-xs"
            >
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b-2 border-[#111827]">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-[#F5CC18] text-[#111827] font-display font-extrabold text-xl flex items-center justify-center shrink-0">
                    MD
                  </div>
                  <div>
                    <h2 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight text-[#111827]">
                      {settings.shopName}
                    </h2>
                    <p className="text-xs text-gray-600 font-medium">{settings.tagline}</p>
                    <p className="text-xs text-gray-500 mt-1 max-w-sm">
                      {settings.address}, {settings.cityStatePin}
                    </p>
                    <p className="text-xs text-gray-600 mt-0.5 font-mono">
                      Ph: {settings.phone} · {settings.email}
                    </p>
                    {showGst && settings.gstin && (
                      <p className="text-xs font-mono font-semibold text-[#111827] mt-1">
                        GSTIN: {settings.gstin}
                      </p>
                    )}
                  </div>
                </div>

                <div className="sm:text-right shrink-0">
                  <div className="inline-block px-3 py-1 rounded bg-[#F5CC18] text-[#111827] font-display font-extrabold text-xs tracking-wide">
                    {showGst ? 'TAX INVOICE' : 'RETAIL RECEIPT'}
                  </div>
                  {isDuplicate && (
                    <div className="mt-1 text-xs font-mono font-bold text-red-600 tracking-wider">
                      [ DUPLICATE COPY ]
                    </div>
                  )}
                  <div className="mt-2 font-mono text-sm font-bold text-[#111827]">
                    {previewInvoice.invoiceNumber}
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5 font-mono">
                    {formatDateTime(previewInvoice.date)}
                  </div>
                </div>
              </div>

              {/* Customer & Payment Meta */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-5 border-b border-gray-200 text-xs">
                <div>
                  <div className="font-semibold text-gray-500 mb-1">Billed To</div>
                  <div className="font-display font-bold text-sm text-[#111827]">
                    {previewInvoice.customerName}
                  </div>
                  {previewInvoice.customerMobile && (
                    <div className="font-mono text-gray-600 mt-0.5">
                      Mobile: {previewInvoice.customerMobile}
                    </div>
                  )}
                  {previewInvoice.customerAddress && (
                    <div className="text-gray-500 mt-0.5">{previewInvoice.customerAddress}</div>
                  )}
                </div>

                <div className="sm:text-right">
                  <div className="font-semibold text-gray-500 mb-1">Payment Summary</div>
                  <div className="text-[#111827] font-semibold">
                    Mode: {previewInvoice.paymentMethod} · Status: {previewInvoice.status}
                  </div>
                  <div className="font-mono text-gray-600 mt-1 space-y-0.5">
                    {previewInvoice.paymentBreakdown.cash > 0 && (
                      <div>Cash: {formatINR(previewInvoice.paymentBreakdown.cash)}</div>
                    )}
                    {previewInvoice.paymentBreakdown.upi > 0 && (
                      <div>UPI: {formatINR(previewInvoice.paymentBreakdown.upi)}</div>
                    )}
                    {previewInvoice.paymentBreakdown.card > 0 && (
                      <div>Card: {formatINR(previewInvoice.paymentBreakdown.card)}</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Return Adjustment Banner */}
              {previewInvoice.returnAdjustmentNote && (
                <div className="mt-4 px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium">
                  Bill Adjusted: {previewInvoice.returnAdjustmentNote}
                </div>
              )}

              {/* Itemized Table */}
              <div className="overflow-x-auto py-4">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-gray-300 text-left text-gray-600">
                      <th className="py-2 pr-2 font-semibold">#</th>
                      <th className="py-2 pr-2 font-semibold">Product / Variant</th>
                      <th className="py-2 px-2 font-semibold text-center">Qty</th>
                      <th className="py-2 px-2 font-semibold text-right">MRP</th>
                      <th className="py-2 px-2 font-semibold text-right">Rate</th>
                      <th className="py-2 px-2 font-semibold text-right">Disc</th>
                      {showGst && <th className="py-2 px-2 font-semibold text-right">GST</th>}
                      <th className="py-2 pl-2 font-semibold text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {previewInvoice.items.length === 0 ? (
                      <tr>
                        <td
                          colSpan={showGst ? 8 : 7}
                          className="py-6 text-center text-xs text-gray-500 italic"
                        >
                          All garments on this invoice have been returned. Total adjusted to ₹0.
                        </td>
                      </tr>
                    ) : (
                      previewInvoice.items.map((item, idx) => (
                      <tr key={item.id}>
                        <td className="py-2.5 pr-2 font-mono text-gray-500">{idx + 1}</td>
                        <td className="py-2.5 pr-2">
                          <div className="font-semibold text-[#111827]">{item.productName}</div>
                          <div className="text-[11px] text-gray-500 font-mono">
                            Size: {item.size} · Colour: {item.colour} · {item.sku}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono font-semibold tabular-nums">
                          {item.quantity}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-gray-500 line-through tabular-nums">
                          {formatINR(item.mrp)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                          {formatINR(item.sellingPrice)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-gray-600 tabular-nums">
                          {item.discountAmount > 0 ? `-${formatINR(item.discountAmount)}` : '—'}
                        </td>
                        {showGst && (
                          <td className="py-2.5 px-2 text-right font-mono text-gray-600 tabular-nums">
                            {item.gstRate}%
                          </td>
                        )}
                        <td className="py-2.5 pl-2 text-right font-mono font-bold text-[#111827] tabular-nums">
                          {formatINR(item.lineTotal)}
                        </td>
                      </tr>
                    ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Totals & Tax Breakdown */}
              <div className="pt-4 border-t border-gray-300 grid grid-cols-1 sm:grid-cols-2 gap-6 items-end">
                <div className="text-xs text-gray-600 space-y-2">
                  {showGst && (
                    <div className="p-3 rounded-lg bg-gray-50 border border-gray-200 font-mono space-y-1">
                      <div className="font-sans font-semibold text-[#111827] text-[11px] mb-1">
                        GST Tax Breakdown (Inclusive)
                      </div>
                      <div className="flex justify-between">
                        <span>Taxable Value:</span>
                        <span>{formatINR(previewInvoice.taxableTotal, true)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>CGST:</span>
                        <span>{formatINR(previewInvoice.cgstTotal, true)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>SGST:</span>
                        <span>{formatINR(previewInvoice.sgstTotal, true)}</span>
                      </div>
                    </div>
                  )}
                  <p className="text-[11px] text-gray-500 leading-relaxed">
                    {settings.invoiceFooterNote}
                  </p>
                </div>

                <div className="space-y-1.5 text-xs font-mono">
                  <div className="flex justify-between text-gray-600">
                    <span>Subtotal:</span>
                    <span className="tabular-nums">{formatINR(previewInvoice.subtotal)}</span>
                  </div>
                  {previewInvoice.itemDiscountTotal > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Item Discounts:</span>
                      <span className="tabular-nums">
                        -{formatINR(previewInvoice.itemDiscountTotal)}
                      </span>
                    </div>
                  )}
                  {previewInvoice.billDiscountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Bill Discount:</span>
                      <span className="tabular-nums">
                        -{formatINR(previewInvoice.billDiscountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-2.5 mt-2 border-t-2 border-[#111827] text-base font-bold text-[#111827]">
                    <span className="font-display">Grand Total</span>
                    <span className="tabular-nums">{formatINR(previewInvoice.grandTotal)}</span>
                  </div>
                  <div className="flex justify-between text-gray-700 pt-1">
                    <span>Amount Paid:</span>
                    <span className="font-semibold tabular-nums">
                      {formatINR(previewInvoice.amountPaid)}
                    </span>
                  </div>
                  {previewInvoice.balanceDue > 0 && (
                    <div className="flex justify-between text-red-600 font-bold">
                      <span>Balance Due:</span>
                      <span className="tabular-nums">{formatINR(previewInvoice.balanceDue)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Signature Footer */}
              <div className="mt-8 pt-4 border-t border-dashed border-gray-300 flex items-center justify-between text-[11px] text-gray-500">
                <span>Thank you for shopping at {settings.shopName}!</span>
                <span className="font-semibold text-[#111827]">Authorized Signatory</span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
