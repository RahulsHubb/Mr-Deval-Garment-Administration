import React, { useMemo, useState } from 'react';
import {
  Search,
  UserPlus,
  Download,
  Edit3,
  MessageCircle,
  Eye,
  X,
  FileText,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Customer } from '../types/store';
import {
  buildWhatsAppDueReminderUrl,
  exportToCSV,
  formatDate,
  formatINR,
} from '../utils/format';

type SegmentFilter = 'All' | 'Repeat' | 'Inactive' | 'With Dues' | 'Opted-In';

export const CustomersPage: React.FC = () => {
  const { db, saveCustomer, toggleCustomerOptIn, openInvoicePreview, notify } = useStore();
  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState<SegmentFilter>('All');

  // Add/Edit Modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [formState, setFormState] = useState({
    name: '',
    mobile: '',
    whatsapp: '',
    email: '',
    address: '',
    pinCode: '',
    dob: '',
    anniversary: '',
    whatsappOptIn: true,
    notes: '',
  });

  // Profile Detail Drawer/Modal
  const [viewingCustomerId, setViewingCustomerId] = useState<string | null>(null);

  const enrichedCustomers = useMemo(() => {
    const thirtyDaysAgo = Date.now() - 30 * 86400000;
    return db.customers.map((c) => {
      const custInvoices = db.invoices.filter((i) => i.customerId === c.id);
      const totalSpend = custInvoices.reduce((s, i) => s + i.grandTotal, 0);
      const pendingDue = custInvoices.reduce((s, i) => s + i.balanceDue, 0);
      const lastOrderTs = custInvoices.length
        ? Math.max(...custInvoices.map((i) => new Date(i.date).getTime()))
        : 0;
      const isRepeat = custInvoices.length >= 2;
      const isInactive = lastOrderTs === 0 || lastOrderTs < thirtyDaysAgo;

      return {
        ...c,
        invoiceCount: custInvoices.length,
        totalSpend,
        pendingDue,
        lastOrderDate: lastOrderTs ? new Date(lastOrderTs).toISOString() : '',
        isRepeat,
        isInactive,
        invoices: custInvoices,
      };
    });
  }, [db.customers, db.invoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedCustomers.filter((c) => {
      if (segment === 'Repeat' && !c.isRepeat) return false;
      if (segment === 'Inactive' && !c.isInactive) return false;
      if (segment === 'With Dues' && c.pendingDue <= 0) return false;
      if (segment === 'Opted-In' && !c.whatsappOptIn) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.mobile.includes(q) ||
        c.whatsapp.includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        c.pinCode.includes(q)
      );
    });
  }, [enrichedCustomers, search, segment]);

  const summary = useMemo(() => {
    return {
      total: enrichedCustomers.length,
      repeat: enrichedCustomers.filter((c) => c.isRepeat).length,
      optIn: enrichedCustomers.filter((c) => c.whatsappOptIn).length,
      totalDues: enrichedCustomers.reduce((s, c) => s + c.pendingDue, 0),
    };
  }, [enrichedCustomers]);

  const viewingCustomer = viewingCustomerId
    ? enrichedCustomers.find((c) => c.id === viewingCustomerId) ?? null
    : null;

  const openAddModal = () => {
    setEditingCustomer(null);
    setFormState({
      name: '',
      mobile: '',
      whatsapp: '',
      email: '',
      address: '',
      pinCode: '',
      dob: '',
      anniversary: '',
      whatsappOptIn: true,
      notes: '',
    });
    setShowFormModal(true);
  };

  const openEditModal = (c: Customer) => {
    setEditingCustomer(c);
    setFormState({
      name: c.name,
      mobile: c.mobile,
      whatsapp: c.whatsapp,
      email: c.email,
      address: c.address,
      pinCode: c.pinCode,
      dob: c.dob,
      anniversary: c.anniversary,
      whatsappOptIn: c.whatsappOptIn,
      notes: c.notes,
    });
    setShowFormModal(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim() || !formState.mobile.trim()) {
      notify('Customer name and mobile number are required', 'error');
      return;
    }
    saveCustomer({
      id: editingCustomer?.id,
      createdAt: editingCustomer?.createdAt,
      ...formState,
      name: formState.name.trim(),
      mobile: formState.mobile.trim(),
      whatsapp: formState.whatsapp.trim() || formState.mobile.trim(),
    });
    setShowFormModal(false);
  };

  const handleExportCsv = () => {
    exportToCSV(
      `mr-deval-customers-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Name',
        'Mobile',
        'WhatsApp',
        'Email',
        'Address',
        'PIN',
        'DOB',
        'Anniversary',
        'Bills',
        'Total Spend',
        'Pending Due',
        'WhatsApp Promo Opt-In',
        'Notes',
      ],
      filtered.map((c) => [
        c.name,
        c.mobile,
        c.whatsapp,
        c.email,
        c.address,
        c.pinCode,
        c.dob,
        c.anniversary,
        c.invoiceCount,
        c.totalSpend,
        c.pendingDue,
        c.whatsappOptIn ? 'Yes' : 'No',
        c.notes,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* CRM KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500">Total Customers</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">{summary.total}</div>
        </div>
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500">Repeat Buyers (2+ Bills)</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {summary.repeat}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500">WhatsApp Promo Opt-In</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">{summary.optIn}</div>
        </div>
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500">Pending Customer Dues</div>
          <div className="mt-1 font-mono text-xl font-bold text-red-600 dark:text-red-400 tabular-nums">
            {formatINR(summary.totalDues)}
          </div>
        </div>
      </div>

      {/* Filter & Actions Toolbar */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, mobile, email, address, PIN..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
            />
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-gray-100 dark:bg-[#0B0F19] overflow-x-auto">
            {(['All', 'Repeat', 'Inactive', 'With Dues', 'Opted-In'] as SegmentFilter[]).map(
              (seg) => (
                <button
                  key={seg}
                  type="button"
                  onClick={() => setSegment(seg)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    segment === seg
                      ? 'bg-[#F5CC18] text-[#111827]'
                      : 'text-gray-600 dark:text-gray-400 hover:text-[#111827] dark:hover:text-white'
                  }`}
                >
                  {seg}
                </button>
              )
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] text-[#111827] text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" /> Add Customer
          </button>
        </div>
      </div>

      {/* Customer Directory Table */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-800 text-left text-xs text-gray-500">
                <th className="py-3.5 px-5 font-medium">Customer</th>
                <th className="py-3.5 px-4 font-medium">Contact &amp; Location</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-4 font-medium text-center">WhatsApp Promo</th>
                <th className="py-3.5 px-4 font-medium text-right">Total Spend</th>
                <th className="py-3.5 px-4 font-medium text-right">Pending Due</th>
                <th className="py-3.5 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-gray-400">
                    No customer profiles match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((cust) => (
                  <tr
                    key={cust.id}
                    className="hover:bg-gray-50 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#111827] dark:text-white">
                        {cust.name}
                      </div>
                      <div className="text-xs text-gray-400">
                        {cust.invoiceCount} bills · Last visit:{' '}
                        {cust.lastOrderDate ? formatDate(cust.lastOrderDate) : 'None yet'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="font-mono text-[#111827] dark:text-gray-200">
                        {cust.mobile}
                      </div>
                      <div className="text-gray-400 truncate max-w-[200px]">
                        {cust.address || 'No address'} {cust.pinCode ? `· ${cust.pinCode}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      <span
                        className={
                          cust.isRepeat
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : 'text-gray-600 dark:text-gray-300 font-medium'
                        }
                      >
                        {cust.isRepeat ? 'Repeat Buyer' : 'Standard'}
                      </span>
                      {cust.isInactive && (
                        <>
                          <span className="text-gray-400"> · </span>
                          <span className="text-amber-600 dark:text-amber-400 font-medium">
                            Inactive 30d+
                          </span>
                        </>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => toggleCustomerOptIn(cust.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                          cust.whatsappOptIn
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-500 border border-gray-200 dark:border-gray-700'
                        }`}
                      >
                        {cust.whatsappOptIn ? 'Opted-In' : 'Opted-Out'}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                      {formatINR(cust.totalSpend)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                      {cust.pendingDue > 0 ? (
                        <span className="text-red-600 dark:text-red-400">
                          {formatINR(cust.pendingDue)}
                        </span>
                      ) : (
                        <span className="text-gray-400">₹0</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingCustomerId(cust.id)}
                          title="View Profile & History"
                          className="p-1.5 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-[#F5CC18] hover:text-[#111827] cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(cust)}
                          title="Edit Customer"
                          className="p-1.5 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {cust.pendingDue > 0 && (
                          <a
                            href={buildWhatsAppDueReminderUrl(
                              cust.name,
                              cust.whatsapp || cust.mobile,
                              cust.pendingDue,
                              db.settings
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Send WhatsApp Due Reminder"
                            className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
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

      {/* Add / Edit Customer Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#111827] w-full max-w-xl rounded-2xl border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden my-auto">
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                {editingCustomer ? 'Edit Customer Profile' : 'Add New Customer'}
              </h3>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Full Name *</label>
                  <input
                    type="text"
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    value={formState.mobile}
                    onChange={(e) => setFormState({ ...formState, mobile: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">WhatsApp Number</label>
                  <input
                    type="tel"
                    value={formState.whatsapp}
                    onChange={(e) => setFormState({ ...formState, whatsapp: e.target.value })}
                    placeholder="Same as mobile if blank"
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Email</label>
                  <input
                    type="email"
                    value={formState.email}
                    onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">PIN Code</label>
                  <input
                    type="text"
                    value={formState.pinCode}
                    onChange={(e) => setFormState({ ...formState, pinCode: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Full Address</label>
                  <input
                    type="text"
                    value={formState.address}
                    onChange={(e) => setFormState({ ...formState, address: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={formState.dob}
                    onChange={(e) => setFormState({ ...formState, dob: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Anniversary Date</label>
                  <input
                    type="date"
                    value={formState.anniversary}
                    onChange={(e) => setFormState({ ...formState, anniversary: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Customer Notes</label>
                  <textarea
                    rows={2}
                    value={formState.notes}
                    onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                    placeholder="Size preferences, style choices, credit terms..."
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.whatsappOptIn}
                  onChange={(e) => setFormState({ ...formState, whatsappOptIn: e.target.checked })}
                  className="rounded accent-[#F5CC18]"
                />
                <span>Opt-in to Promotional WhatsApp Offers &amp; Festive Catalogs</span>
              </label>

              <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] text-[#111827] text-xs font-bold cursor-pointer"
                >
                  Save Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Detail & Purchase History Modal */}
      {viewingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#111827] w-full max-w-2xl rounded-2xl border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 bg-[#111827] text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-display font-bold text-lg">{viewingCustomer.name}</h3>
                <p className="text-xs text-gray-400 font-mono">
                  {viewingCustomer.mobile} · {viewingCustomer.email || 'No email'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingCustomerId(null)}
                className="p-1.5 text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-800">
                  <div className="text-[11px] text-gray-500">Lifetime Spend</div>
                  <div className="font-mono text-lg font-bold mt-0.5 tabular-nums">
                    {formatINR(viewingCustomer.totalSpend)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-800">
                  <div className="text-[11px] text-gray-500">Pending Balance</div>
                  <div className="font-mono text-lg font-bold text-red-600 dark:text-red-400 mt-0.5 tabular-nums">
                    {formatINR(viewingCustomer.pendingDue)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-800">
                  <div className="text-[11px] text-gray-500">Total Bills</div>
                  <div className="font-mono text-lg font-bold mt-0.5 tabular-nums">
                    {viewingCustomer.invoiceCount}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-gray-400 block">Address</span>
                  <span className="font-medium">
                    {viewingCustomer.address || '—'} {viewingCustomer.pinCode}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block">DOB / Anniversary</span>
                  <span className="font-mono">
                    DOB: {viewingCustomer.dob || '—'} · Anniv: {viewingCustomer.anniversary || '—'}
                  </span>
                </div>
                {viewingCustomer.notes && (
                  <div className="sm:col-span-2">
                    <span className="text-gray-400 block">Notes</span>
                    <span>{viewingCustomer.notes}</span>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-display font-bold text-sm">Purchase History</h4>
                  {viewingCustomer.pendingDue > 0 && (
                    <a
                      href={buildWhatsAppDueReminderUrl(
                        viewingCustomer.name,
                        viewingCustomer.whatsapp || viewingCustomer.mobile,
                        viewingCustomer.pendingDue,
                        db.settings
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] text-[#111827] text-xs font-bold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Send Due Reminder
                    </a>
                  )}
                </div>

                {viewingCustomer.invoices.length === 0 ? (
                  <p className="text-xs text-gray-400 py-4">No invoices recorded yet.</p>
                ) : (
                  <div className="divide-y divide-gray-100 dark:divide-gray-800 border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden">
                    {viewingCustomer.invoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-gray-50 dark:hover:bg-white/[0.02]"
                      >
                        <div>
                          <div className="font-mono font-bold">{inv.invoiceNumber}</div>
                          <div className="text-gray-400">
                            {formatDate(inv.date)} · {inv.items.length} line items · {inv.status}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right font-mono">
                            <div className="font-bold">{formatINR(inv.grandTotal)}</div>
                            {inv.balanceDue > 0 && (
                              <div className="text-red-500">Due {formatINR(inv.balanceDue)}</div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => openInvoicePreview(inv.id)}
                            className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-[#F5CC18] hover:text-[#111827] cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
