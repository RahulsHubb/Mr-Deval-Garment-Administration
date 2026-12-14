import React, { useMemo, useState } from 'react';
import { Plus, Truck, Receipt, Edit3, Trash2, X, IndianRupee } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { PurchaseItem, Supplier } from '../types/store';
import { formatDate, formatINR, toInputDate } from '../utils/format';

export const PurchasesPage: React.FC = () => {
  const { db, saveSupplier, createPurchaseBill, payPurchaseDue, notify } = useStore();
  const [subTab, setSubTab] = useState<'bills' | 'suppliers'>('bills');

  // Supplier Modal
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [supForm, setSupForm] = useState({
    name: '',
    contactPerson: '',
    mobile: '',
    email: '',
    gstin: '',
    address: '',
    city: '',
    notes: '',
  });

  // Purchase Bill Modal
  const [showBillModal, setShowBillModal] = useState(false);
  const [billNumber, setBillNumber] = useState('');
  const [billDate, setBillDate] = useState(toInputDate());
  const [billSupplierId, setBillSupplierId] = useState('');
  const [billPayMethod, setBillPayMethod] = useState<'Cash' | 'UPI' | 'Bank Transfer' | 'Credit'>(
    'Bank Transfer'
  );
  const [billAmountPaid, setBillAmountPaid] = useState('');
  const [billNotes, setBillNotes] = useState('');
  const [billItems, setBillItems] = useState<PurchaseItem[]>([]);

  // Line item builder
  const [selProductId, setSelProductId] = useState('');
  const [selVariantId, setSelVariantId] = useState('');
  const [selQty, setSelQty] = useState('10');
  const [selCost, setSelCost] = useState('');

  // Pay Supplier Due Modal
  const [payDueTargetId, setPayDueTargetId] = useState<string | null>(null);
  const [payDueAmount, setPayDueAmount] = useState('');

  const summary = useMemo(() => {
    const totalPurchased = db.purchases.reduce((s, p) => s + p.totalAmount, 0);
    const totalPaid = db.purchases.reduce((s, p) => s + p.amountPaid, 0);
    const totalDue = db.purchases.reduce((s, p) => s + p.balanceDue, 0);
    return {
      supplierCount: db.suppliers.length,
      totalPurchased,
      totalPaid,
      totalDue,
    };
  }, [db.purchases, db.suppliers]);

  const selectedProduct = db.products.find((p) => p.id === selProductId);

  const openAddSupplier = () => {
    setEditingSupplier(null);
    setSupForm({
      name: '',
      contactPerson: '',
      mobile: '',
      email: '',
      gstin: '',
      address: '',
      city: '',
      notes: '',
    });
    setShowSupplierModal(true);
  };

  const openEditSupplier = (s: Supplier) => {
    setEditingSupplier(s);
    setSupForm({
      name: s.name,
      contactPerson: s.contactPerson,
      mobile: s.mobile,
      email: s.email,
      gstin: s.gstin,
      address: s.address,
      city: s.city,
      notes: s.notes,
    });
    setShowSupplierModal(true);
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supForm.name.trim() || !supForm.mobile.trim()) {
      notify('Supplier name and mobile are required', 'error');
      return;
    }
    saveSupplier({
      id: editingSupplier?.id,
      createdAt: editingSupplier?.createdAt,
      ...supForm,
      name: supForm.name.trim(),
    });
    setShowSupplierModal(false);
  };

  const openNewBillModal = () => {
    setBillNumber(`PB-${new Date().getFullYear()}-${String(db.purchases.length + 405)}`);
    setBillDate(toInputDate());
    setBillSupplierId(db.suppliers[0]?.id || '');
    setBillPayMethod('Bank Transfer');
    setBillAmountPaid('');
    setBillNotes('');
    setBillItems([]);
    const firstProd = db.products[0];
    setSelProductId(firstProd?.id || '');
    setSelVariantId(firstProd?.variants[0]?.id || '');
    setSelCost(firstProd ? String(firstProd.purchaseCost) : '');
    setSelQty('10');
    setShowBillModal(true);
  };

  const handleAddBillItem = () => {
    const prod = db.products.find((p) => p.id === selProductId);
    const variant = prod?.variants.find((v) => v.id === selVariantId);
    const qty = parseInt(selQty, 10);
    const cost = parseFloat(selCost);
    if (!prod || !variant || Number.isNaN(qty) || qty <= 0 || Number.isNaN(cost) || cost < 0) {
      notify('Select product, variant, quantity, and valid unit cost', 'error');
      return;
    }
    setBillItems((prev) => [
      ...prev,
      {
        productId: prod.id,
        productName: prod.name,
        variantId: variant.id,
        size: variant.size,
        colour: variant.colour,
        quantity: qty,
        unitCost: cost,
        totalCost: qty * cost,
      },
    ]);
  };

  const billTotal = billItems.reduce((s, i) => s + i.totalCost, 0);

  const handleSaveBill = (e: React.FormEvent) => {
    e.preventDefault();
    const supplier = db.suppliers.find((s) => s.id === billSupplierId);
    if (!supplier) {
      notify('Select a supplier', 'error');
      return;
    }
    if (billItems.length === 0) {
      notify('Add at least one garment item to the purchase bill', 'error');
      return;
    }
    const paid =
      billAmountPaid === ''
        ? billTotal
        : Math.min(billTotal, Math.max(0, parseFloat(billAmountPaid) || 0));
    createPurchaseBill({
      billNumber: billNumber.trim() || `PB-${Date.now()}`,
      date: new Date(billDate).toISOString(),
      supplierId: supplier.id,
      supplierName: supplier.name,
      items: billItems,
      totalAmount: billTotal,
      amountPaid: paid,
      balanceDue: Math.max(0, billTotal - paid),
      paymentMethod: billPayMethod,
      notes: billNotes.trim(),
    });
    setShowBillModal(false);
  };

  const handleRecordSupplierDuePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payDueTargetId) return;
    const amt = parseFloat(payDueAmount);
    if (Number.isNaN(amt) || amt <= 0) return;
    payPurchaseDue(payDueTargetId, amt);
    setPayDueTargetId(null);
    setPayDueAmount('');
  };

  const payDueBill = payDueTargetId ? db.purchases.find((p) => p.id === payDueTargetId) : null;

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500">Registered Suppliers</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">
            {summary.supplierCount}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500">Total Purchases</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">
            {formatINR(summary.totalPurchased)}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500">Paid to Suppliers</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatINR(summary.totalPaid)}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500">Outstanding Supplier Dues</div>
          <div className="mt-1 font-mono text-xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            {formatINR(summary.totalDue)}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-gray-100 dark:bg-[#0B0F19]">
          <button
            type="button"
            onClick={() => setSubTab('bills')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              subTab === 'bills'
                ? 'bg-[#F5CC18] text-[#111827]'
                : 'text-gray-600 dark:text-gray-400'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" /> Purchase Bills ({db.purchases.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('suppliers')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              subTab === 'suppliers'
                ? 'bg-[#F5CC18] text-[#111827]'
                : 'text-gray-600 dark:text-gray-400'
            }`}
          >
            <Truck className="w-3.5 h-3.5" /> Supplier Directory ({db.suppliers.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openAddSupplier}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Supplier
          </button>
          <button
            type="button"
            onClick={openNewBillModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] text-[#111827] text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Record Purchase Bill
          </button>
        </div>
      </div>

      {/* Purchase Bills Table */}
      {subTab === 'bills' ? (
        <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800 text-left text-xs text-gray-500">
                  <th className="py-3.5 px-5 font-medium">Bill No &amp; Date</th>
                  <th className="py-3.5 px-4 font-medium">Supplier</th>
                  <th className="py-3.5 px-4 font-medium">Stock Restocked</th>
                  <th className="py-3.5 px-4 font-medium text-right">Total</th>
                  <th className="py-3.5 px-4 font-medium text-right">Paid</th>
                  <th className="py-3.5 px-4 font-medium text-right">Balance Due</th>
                  <th className="py-3.5 px-5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {db.purchases.map((bill) => (
                  <tr
                    key={bill.id}
                    className="hover:bg-gray-50 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="font-mono text-xs font-bold">{bill.billNumber}</div>
                      <div className="text-[11px] text-gray-400">{formatDate(bill.date)}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-xs sm:text-sm">{bill.supplierName}</div>
                      <div className="text-[11px] text-gray-400">{bill.paymentMethod}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-gray-600 dark:text-gray-300">
                      {bill.items.map((item, idx) => (
                        <div key={idx} className="truncate max-w-[240px]">
                          {item.productName} ({item.size}/{item.colour}) ×{item.quantity}
                        </div>
                      ))}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                      {formatINR(bill.totalAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                      {formatINR(bill.amountPaid)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                      {bill.balanceDue > 0 ? (
                        <span className="text-amber-600 dark:text-amber-400">
                          {formatINR(bill.balanceDue)}
                        </span>
                      ) : (
                        <span className="text-gray-400">Settled</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      {bill.balanceDue > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayDueTargetId(bill.id);
                            setPayDueAmount(String(bill.balanceDue));
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F5CC18] text-[#111827] text-xs font-bold cursor-pointer"
                        >
                          <IndianRupee className="w-3 h-3" /> Pay Due
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Suppliers Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {db.suppliers.map((sup) => {
            const supBills = db.purchases.filter((p) => p.supplierId === sup.id);
            const totalBought = supBills.reduce((s, p) => s + p.totalAmount, 0);
            const totalDue = supBills.reduce((s, p) => s + p.balanceDue, 0);
            return (
              <div
                key={sup.id}
                className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-base">{sup.name}</h3>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {sup.contactPerson} · {sup.city}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditSupplier(sup)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-[#111827] dark:hover:text-[#F5CC18] cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="mt-3 text-xs font-mono text-gray-500 space-y-1">
                    <div>Ph: {sup.mobile} · {sup.email || '—'}</div>
                    <div>GSTIN: {sup.gstin || 'Unregistered'}</div>
                    <div className="font-sans text-gray-400">{sup.address}</div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs font-mono">
                  <div>
                    <span className="text-gray-400 block font-sans">Purchases ({supBills.length})</span>
                    <span className="font-bold">{formatINR(totalBought)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-gray-400 block font-sans">Outstanding</span>
                    <span
                      className={
                        totalDue > 0
                          ? 'font-bold text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400 font-semibold'
                      }
                    >
                      {formatINR(totalDue)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Supplier Modal */}
      {showSupplierModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#111827] w-full max-w-lg rounded-2xl border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden my-auto">
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                {editingSupplier ? 'Edit Supplier' : 'Add New Supplier'}
              </h3>
              <button
                type="button"
                onClick={() => setShowSupplierModal(false)}
                className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveSupplier} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Supplier / Mill Name *</label>
                  <input
                    type="text"
                    value={supForm.name}
                    onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Contact Person</label>
                  <input
                    type="text"
                    value={supForm.contactPerson}
                    onChange={(e) => setSupForm({ ...supForm, contactPerson: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Mobile *</label>
                  <input
                    type="tel"
                    value={supForm.mobile}
                    onChange={(e) => setSupForm({ ...supForm, mobile: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">GSTIN</label>
                  <input
                    type="text"
                    value={supForm.gstin}
                    onChange={(e) => setSupForm({ ...supForm, gstin: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">City</label>
                  <input
                    type="text"
                    value={supForm.city}
                    onChange={(e) => setSupForm({ ...supForm, city: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Email</label>
                  <input
                    type="email"
                    value={supForm.email}
                    onChange={(e) => setSupForm({ ...supForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Address</label>
                  <input
                    type="text"
                    value={supForm.address}
                    onChange={(e) => setSupForm({ ...supForm, address: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSupplierModal(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#F5CC18] text-[#111827] text-xs font-bold cursor-pointer"
                >
                  Save Supplier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Purchase Bill Modal (Auto-updates variant stock) */}
      {showBillModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#111827] w-full max-w-2xl rounded-2xl border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-display font-bold text-base">Record Purchase Bill</h3>
                <p className="text-xs text-gray-500">
                  Saving automatically adds purchased quantities into variant stock
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBillModal(false)}
                className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBill} className="overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Bill No *</label>
                  <input
                    type="text"
                    value={billNumber}
                    onChange={(e) => setBillNumber(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Bill Date *</label>
                  <input
                    type="date"
                    value={billDate}
                    onChange={(e) => setBillDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Supplier *</label>
                  <select
                    value={billSupplierId}
                    onChange={(e) => setBillSupplierId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    required
                  >
                    {db.suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Add Item Row */}
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-800 space-y-3">
                <div className="text-xs font-bold">Add Garment Lot to Bill</div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] text-gray-500 mb-1">Garment</label>
                    <select
                      value={selProductId}
                      onChange={(e) => {
                        const prod = db.products.find((p) => p.id === e.target.value);
                        setSelProductId(e.target.value);
                        setSelVariantId(prod?.variants[0]?.id || '');
                        setSelCost(prod ? String(prod.purchaseCost) : '');
                      }}
                      className="w-full px-2.5 py-2 text-xs rounded-lg bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700"
                    >
                      {db.products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] text-gray-500 mb-1">Variant</label>
                    <select
                      value={selVariantId}
                      onChange={(e) => setSelVariantId(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-lg bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700"
                    >
                      {(selectedProduct?.variants || []).map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.size} / {v.colour}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-gray-500 mb-1">Qty</label>
                    <input
                      type="number"
                      min={1}
                      value={selQty}
                      onChange={(e) => setSelQty(e.target.value)}
                      className="w-full px-2 py-2 text-xs font-mono rounded-lg bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-gray-500 mb-1">Cost (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={selCost}
                      onChange={(e) => setSelCost(e.target.value)}
                      className="w-full px-2 py-2 text-xs font-mono rounded-lg bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAddBillItem}
                  className="px-3.5 py-1.5 rounded-lg bg-[#111827] dark:bg-[#F5CC18] text-white dark:text-[#111827] text-xs font-bold cursor-pointer"
                >
                  + Add Line Item
                </button>
              </div>

              {billItems.length > 0 && (
                <div className="divide-y divide-gray-100 dark:divide-gray-800 border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden">
                  {billItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-semibold">{item.productName}</div>
                        <div className="font-mono text-gray-400">
                          Size {item.size} · {item.colour} · {item.quantity} ×{' '}
                          {formatINR(item.unitCost)}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold">{formatINR(item.totalCost)}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setBillItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-gray-400 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="px-3.5 py-2.5 bg-gray-50 dark:bg-[#0B0F19] flex justify-between font-mono text-sm font-bold">
                    <span>Bill Total</span>
                    <span>{formatINR(billTotal)}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Payment Mode</label>
                  <select
                    value={billPayMethod}
                    onChange={(e) =>
                      setBillPayMethod(
                        e.target.value as 'Cash' | 'UPI' | 'Bank Transfer' | 'Credit'
                      )
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  >
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Credit">Credit</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Amount Paid Now (blank = full)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={billTotal}
                    value={billAmountPaid}
                    onChange={(e) => setBillAmountPaid(e.target.value)}
                    placeholder={String(billTotal)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Notes</label>
                  <input
                    type="text"
                    value={billNotes}
                    onChange={(e) => setBillNotes(e.target.value)}
                    placeholder="Lot or credit term note"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBillModal(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] text-[#111827] text-xs font-bold cursor-pointer"
                >
                  Save Bill &amp; Restock Inventory
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Supplier Due Modal */}
      {payDueBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#111827] w-full max-w-sm rounded-2xl border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base">Pay Supplier Balance</h3>
                <p className="text-xs text-gray-500">
                  {payDueBill.billNumber} · {payDueBill.supplierName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayDueTargetId(null)}
                className="p-1 text-gray-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRecordSupplierDuePayment} className="p-5 space-y-4">
              <div className="text-xs font-mono">
                Remaining Due:{' '}
                <strong className="text-amber-600 dark:text-amber-400">
                  {formatINR(payDueBill.balanceDue)}
                </strong>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Payment Amount (₹)</label>
                <input
                  type="number"
                  min={1}
                  max={payDueBill.balanceDue}
                  value={payDueAmount}
                  onChange={(e) => setPayDueAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPayDueTargetId(null)}
                  className="px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#F5CC18] text-[#111827] text-xs font-bold cursor-pointer"
                >
                  Record Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
