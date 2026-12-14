import React, { useMemo, useState } from 'react';
import { Search, RotateCcw, ArrowLeftRight, CheckCircle2, Plus, Trash2, FileText } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  ExchangeItemEntry,
  ReturnCondition,
  ReturnItemEntry,
  ReturnResolution,
} from '../types/store';
import { formatDateTime, formatINR } from '../utils/format';

export const ReturnsPage: React.FC = () => {
  const { db, createReturnRecord, openInvoicePreview, notify } = useStore();

  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [selectedReturnMap, setSelectedReturnMap] = useState<
    Record<string, { selected: boolean; qty: number; condition: ReturnCondition }>
  >({});

  const [reason, setReason] = useState('Size fit issue');
  const [resolution, setResolution] = useState<ReturnResolution>('Exchange');
  const [refundMode, setRefundMode] = useState<'Cash' | 'UPI' | 'Store Credit'>('Cash');
  const [notes, setNotes] = useState('');

  // Exchange replacement builder
  const [exchangeItems, setExchangeItems] = useState<ExchangeItemEntry[]>([]);
  const [exProdId, setExProdId] = useState(db.products[0]?.id || '');
  const [exVarId, setExVarId] = useState(db.products[0]?.variants[0]?.id || '');
  const [exQty, setExQty] = useState('1');

  const matchingInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    if (!q) return db.invoices.slice(0, 10);
    return db.invoices.filter(
      (i) =>
        i.invoiceNumber.toLowerCase().includes(q) ||
        i.customerName.toLowerCase().includes(q) ||
        i.customerMobile.includes(q)
    );
  }, [db.invoices, invoiceSearch]);

  const selectedInvoice = db.invoices.find((i) => i.id === selectedInvoiceId) || null;
  const exProduct = db.products.find((p) => p.id === exProdId);

  const handleSelectInvoice = (invId: string) => {
    setSelectedInvoiceId(invId);
    const inv = db.invoices.find((i) => i.id === invId);
    if (!inv) {
      setSelectedReturnMap({});
      return;
    }
    const init: Record<string, { selected: boolean; qty: number; condition: ReturnCondition }> = {};
    for (const item of inv.items) {
      init[item.id] = { selected: false, qty: 1, condition: 'Good' };
    }
    setSelectedReturnMap(init);
    setExchangeItems([]);
  };

  const returnedEntries: ReturnItemEntry[] = useMemo(() => {
    if (!selectedInvoice) return [];
    const list: ReturnItemEntry[] = [];
    for (const item of selectedInvoice.items) {
      const cfg = selectedReturnMap[item.id];
      if (cfg && cfg.selected && cfg.qty > 0) {
        const unitVal = +(item.lineTotal / Math.max(1, item.quantity)).toFixed(2);
        list.push({
          invoiceItemId: item.id,
          productId: item.productId,
          productName: item.productName,
          variantId: item.variantId,
          size: item.size,
          colour: item.colour,
          quantity: Math.min(cfg.qty, item.quantity),
          unitRefundValue: unitVal,
          condition: cfg.condition,
        });
      }
    }
    return list;
  }, [selectedInvoice, selectedReturnMap]);

  const returnValue = returnedEntries.reduce((s, r) => s + r.unitRefundValue * r.quantity, 0);
  const exchangeValue =
    resolution === 'Exchange'
      ? exchangeItems.reduce((s, e) => s + e.unitPrice * e.quantity, 0)
      : 0;
  // Positive = customer pays extra; Negative = store refunds customer
  const netAdjustment = +(exchangeValue - returnValue).toFixed(2);

  const handleAddExchangeItem = () => {
    const prod = db.products.find((p) => p.id === exProdId);
    const variant = prod?.variants.find((v) => v.id === exVarId);
    const qty = parseInt(exQty, 10) || 1;
    if (!prod || !variant) return;
    if (variant.stock < qty) {
      notify(`Only ${variant.stock} pcs in stock for ${variant.size} / ${variant.colour}`, 'error');
      return;
    }
    setExchangeItems((prev) => [
      ...prev,
      {
        productId: prod.id,
        productName: prod.name,
        variantId: variant.id,
        size: variant.size,
        colour: variant.colour,
        quantity: qty,
        unitPrice: prod.sellingPrice,
      },
    ]);
  };

  const handleProcessReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) {
      notify('Select an original invoice first', 'error');
      return;
    }
    if (returnedEntries.length === 0) {
      notify('Select at least one returned item from the invoice', 'error');
      return;
    }
    if (resolution === 'Exchange' && exchangeItems.length === 0) {
      notify('Add at least one replacement garment for Exchange', 'error');
      return;
    }

    createReturnRecord({
      date: new Date().toISOString(),
      invoiceId: selectedInvoice.id,
      invoiceNumber: selectedInvoice.invoiceNumber,
      customerName: selectedInvoice.customerName,
      reason: reason.trim() || 'Customer return',
      resolution,
      returnedItems: returnedEntries,
      exchangeItems: resolution === 'Exchange' ? exchangeItems : [],
      returnValue,
      exchangeValue,
      netAdjustment,
      refundMode,
      notes: notes.trim(),
    });

    setSelectedInvoiceId('');
    setSelectedReturnMap({});
    setExchangeItems([]);
    setNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Return / Exchange Processor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Step 1: Lookup Original Invoice */}
        <div className="xl:col-span-4 bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 space-y-4">
          <div>
            <h2 className="font-display font-bold text-base">1. Look Up Original Invoice</h2>
            <p className="text-xs text-gray-500">
              Search by invoice number, customer name, or mobile
            </p>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={invoiceSearch}
              onChange={(e) => setInvoiceSearch(e.target.value)}
              placeholder="e.g. INV-2026-1014 or Priya..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
            />
          </div>

          <div className="divide-y divide-gray-100 dark:divide-gray-800 max-h-96 overflow-y-auto border border-gray-200 dark:border-gray-800 rounded-xl">
            {matchingInvoices.map((inv) => {
              const active = inv.id === selectedInvoiceId;
              return (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => handleSelectInvoice(inv.id)}
                  className={`w-full p-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F5CC18]/20 dark:bg-[#F5CC18]/15'
                      : 'hover:bg-gray-50 dark:hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold">{inv.invoiceNumber}</span>
                    <span className="font-mono text-xs font-semibold tabular-nums">
                      {formatINR(inv.grandTotal)}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5 truncate">
                    {inv.customerName} · {inv.items.reduce((s, i) => s + i.quantity, 0)} pcs
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Process Return or Exchange */}
        <form
          onSubmit={handleProcessReturn}
          className="xl:col-span-8 bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100 dark:border-gray-800">
            <div>
              <h2 className="font-display font-bold text-base">
                2. Select Returned Garments &amp; Resolution
              </h2>
              <p className="text-xs text-gray-500">
                Good condition items restock automatically; Damaged items are logged separately
              </p>
            </div>
            <div className="inline-flex items-center p-1 rounded-xl bg-gray-100 dark:bg-[#0B0F19]">
              <button
                type="button"
                onClick={() => setResolution('Exchange')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  resolution === 'Exchange'
                    ? 'bg-[#F5CC18] text-[#111827]'
                    : 'text-gray-600 dark:text-gray-400'
                }`}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" /> Exchange
              </button>
              <button
                type="button"
                onClick={() => setResolution('Refund')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  resolution === 'Refund'
                    ? 'bg-[#F5CC18] text-[#111827]'
                    : 'text-gray-600 dark:text-gray-400'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" /> Refund
              </button>
            </div>
          </div>

          {!selectedInvoice ? (
            <div className="py-12 text-center text-sm text-gray-400">
              Select an invoice on the left to inspect its items and initiate a return or exchange.
            </div>
          ) : (
            <>
              <div className="text-xs flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-800">
                <div>
                  <span className="font-mono font-bold">{selectedInvoice.invoiceNumber}</span>
                  <span className="text-gray-400"> · </span>
                  <span className="font-semibold">{selectedInvoice.customerName}</span>
                </div>
                <span className="font-mono text-gray-500">
                  {formatDateTime(selectedInvoice.date)}
                </span>
              </div>

              {/* Selectable Returned Items */}
              {selectedInvoice.items.length === 0 ? (
                <div className="p-6 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
                  <span>
                    All garments on <strong>{selectedInvoice.invoiceNumber}</strong> have already been
                    returned and this bill is adjusted to ₹0.
                  </span>
                  <button
                    type="button"
                    onClick={() => openInvoicePreview(selectedInvoice.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#111827] text-white font-semibold shrink-0 cursor-pointer"
                  >
                    View Adjusted Bill
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedInvoice.items.map((item) => {
                  const cfg = selectedReturnMap[item.id] || {
                    selected: false,
                    qty: 1,
                    condition: 'Good' as ReturnCondition,
                  };
                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        cfg.selected
                          ? 'border-[#F5CC18] bg-[#F5CC18]/10'
                          : 'border-gray-200 dark:border-gray-800'
                      }`}
                    >
                      <label className="flex items-start gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cfg.selected}
                          onChange={(e) =>
                            setSelectedReturnMap((prev) => ({
                              ...prev,
                              [item.id]: { ...cfg, selected: e.target.checked },
                            }))
                          }
                          className="mt-1 rounded accent-[#F5CC18]"
                        />
                        <div>
                          <div className="text-xs font-bold">{item.productName}</div>
                          <div className="text-[11px] font-mono text-gray-500">
                            Size {item.size} · {item.colour} · Billed Qty: {item.quantity} ·{' '}
                            {formatINR(item.lineTotal / Math.max(1, item.quantity))}/pc
                          </div>
                        </div>
                      </label>

                      {cfg.selected && (
                        <div className="flex items-center gap-2 pl-6 sm:pl-0">
                          <label className="text-[11px] text-gray-500">Qty</label>
                          <input
                            type="number"
                            min={1}
                            max={item.quantity}
                            value={cfg.qty}
                            onChange={(e) =>
                              setSelectedReturnMap((prev) => ({
                                ...prev,
                                [item.id]: {
                                  ...cfg,
                                  qty: Math.min(
                                    item.quantity,
                                    Math.max(1, parseInt(e.target.value, 10) || 1)
                                  ),
                                },
                              }))
                            }
                            className="w-16 px-2 py-1 text-xs font-mono rounded-lg bg-white dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                          />
                          <select
                            value={cfg.condition}
                            onChange={(e) =>
                              setSelectedReturnMap((prev) => ({
                                ...prev,
                                [item.id]: {
                                  ...cfg,
                                  condition: e.target.value as ReturnCondition,
                                },
                              }))
                            }
                            className="px-2.5 py-1 text-xs rounded-lg bg-white dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                          >
                            <option value="Good">Good (Restock)</option>
                            <option value="Damaged">Damaged (Do Not Restock)</option>
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })}
                </div>
              )}

              {/* Exchange Replacement Picker */}
              {resolution === 'Exchange' && (
                <div className="p-4 rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-800 space-y-3">
                  <div className="text-xs font-bold">Select Exchange Replacement Garment</div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] text-gray-500 mb-1">Garment</label>
                      <select
                        value={exProdId}
                        onChange={(e) => {
                          const p = db.products.find((pr) => pr.id === e.target.value);
                          setExProdId(e.target.value);
                          setExVarId(p?.variants[0]?.id || '');
                        }}
                        className="w-full px-2.5 py-2 text-xs rounded-lg bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700"
                      >
                        {db.products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({formatINR(p.sellingPrice)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] text-gray-500 mb-1">Size / Colour</label>
                      <select
                        value={exVarId}
                        onChange={(e) => setExVarId(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs rounded-lg bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700"
                      >
                        {(exProduct?.variants || []).map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.size} / {v.colour} ({v.stock} left)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-1">
                      <label className="block text-[11px] text-gray-500 mb-1">Qty</label>
                      <input
                        type="number"
                        min={1}
                        value={exQty}
                        onChange={(e) => setExQty(e.target.value)}
                        className="w-full px-2 py-2 text-xs font-mono rounded-lg bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="button"
                        onClick={handleAddExchangeItem}
                        className="w-full py-2 px-3 rounded-lg bg-[#111827] dark:bg-[#F5CC18] text-white dark:text-[#111827] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  </div>

                  {exchangeItems.length > 0 && (
                    <div className="divide-y divide-gray-200 dark:divide-gray-800 pt-2">
                      {exchangeItems.map((ex, idx) => (
                        <div
                          key={idx}
                          className="py-2 flex items-center justify-between text-xs"
                        >
                          <span>
                            {ex.productName} ({ex.size}/{ex.colour}) ×{ex.quantity}
                          </span>
                          <div className="flex items-center gap-2 font-mono">
                            <span className="font-bold">{formatINR(ex.unitPrice * ex.quantity)}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setExchangeItems((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-gray-400 hover:text-red-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Reason, Settlement Mode & Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Return Reason *</label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Size fit issue, defect"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Refund / Diff Mode</label>
                  <select
                    value={refundMode}
                    onChange={(e) =>
                      setRefundMode(e.target.value as 'Cash' | 'UPI' | 'Store Credit')
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Store Credit">Store Credit</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Notes</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional counter remarks"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
              </div>

              {/* Financial Difference Summary */}
              <div className="p-4 rounded-xl bg-[#111827] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="font-mono text-xs space-y-1">
                  <div>
                    Returned Value: <strong className="text-[#F5CC18]">{formatINR(returnValue)}</strong>
                    {resolution === 'Exchange' && (
                      <>
                        {' · '}Replacement Value: <strong>{formatINR(exchangeValue)}</strong>
                      </>
                    )}
                  </div>
                  <div className="text-sm font-bold">
                    {netAdjustment > 0
                      ? `Customer Pays Difference: ${formatINR(netAdjustment)}`
                      : netAdjustment < 0
                      ? `Store Refunds Customer: ${formatINR(Math.abs(netAdjustment))} (${refundMode})`
                      : 'Even Exchange (₹0 Difference)'}
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] text-[#111827] text-xs font-extrabold cursor-pointer shrink-0"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Confirm {resolution}
                </button>
              </div>
            </>
          )}
        </form>
      </div>

      {/* Returns & Exchanges History */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="font-display font-bold text-base">Returns &amp; Exchanges Log</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-800 text-left text-xs text-gray-500">
                <th className="py-3.5 px-5 font-medium">Return No &amp; Date</th>
                <th className="py-3.5 px-4 font-medium">Original Bill &amp; Customer</th>
                <th className="py-3.5 px-4 font-medium">Returned Items (Condition)</th>
                <th className="py-3.5 px-4 font-medium">Resolution &amp; Reason</th>
                <th className="py-3.5 px-5 font-medium text-right">Net Adjustment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {db.returns.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-gray-400">
                    No returns or exchanges logged yet.
                  </td>
                </tr>
              ) : (
                db.returns.map((ret) => (
                  <tr key={ret.id}>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="font-mono text-xs font-bold">{ret.returnNumber}</div>
                      <div className="text-[11px] text-gray-400">{formatDateTime(ret.date)}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => openInvoicePreview(ret.invoiceId)}
                        className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#111827] dark:text-[#F5CC18] hover:underline cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {ret.invoiceNumber}
                      </button>
                      <div className="text-xs text-gray-500">{ret.customerName}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      {ret.returnedItems.map((ri, idx) => (
                        <div key={idx}>
                          {ri.productName} ({ri.size}/{ri.colour}) ×{ri.quantity} —{' '}
                          <span
                            className={
                              ri.condition === 'Good'
                                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                : 'text-red-600 dark:text-red-400 font-semibold'
                            }
                          >
                            {ri.condition}
                          </span>
                        </div>
                      ))}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="font-semibold">{ret.resolution}</div>
                      <div className="text-gray-400">{ret.reason}</div>
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-xs font-bold whitespace-nowrap">
                      {ret.netAdjustment > 0 ? (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          +{formatINR(ret.netAdjustment)} (Collected)
                        </span>
                      ) : ret.netAdjustment < 0 ? (
                        <span className="text-red-600 dark:text-red-400">
                          -{formatINR(Math.abs(ret.netAdjustment))} (Refund)
                        </span>
                      ) : (
                        <span className="text-gray-500">₹0 (Even)</span>
                      )}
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
