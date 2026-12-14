import React, { useEffect, useRef, useState } from 'react';
import {
  Save,
  Download,
  Upload,
  RotateCcw,
  Sun,
  Moon,
  AlertTriangle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { StoreSettings } from '../types/store';

export const SettingsPage: React.FC = () => {
  const {
    db,
    updateSettings,
    restoreDatabase,
    resetDemoData,
    theme,
    toggleTheme,
    notify,
  } = useStore();

  const [form, setForm] = useState<StoreSettings>(db.settings);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setForm(db.settings);
  }, [db.settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.shopName.trim()) {
      notify('Store name cannot be empty', 'error');
      return;
    }
    updateSettings({
      ...form,
      shopName: form.shopName.trim(),
      invoicePrefix: form.invoicePrefix.trim().toUpperCase() || 'INV',
      gstin: form.gstin.trim().toUpperCase(),
    });
  };

  const handleDownloadBackup = () => {
    const json = JSON.stringify(db, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mr-deval-garments-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('Full JSON database backup downloaded');
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const result = restoreDatabase(content);
      if (!result.ok && result.error) {
        notify(result.error, 'error');
      } else {
        // Sync form state with restored settings
        try {
          const parsed = JSON.parse(content);
          if (parsed.settings) setForm(parsed.settings);
        } catch {
          // ignore
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <form onSubmit={handleSave} className="space-y-6">
        {/* Store Profile & Tax Mode */}
        <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100 dark:border-gray-800">
            <div>
              <h2 className="font-display font-bold text-base">Store Profile &amp; Invoice Identity</h2>
              <p className="text-xs text-gray-500">
                Printed on all PDF invoices, cash memos, and WhatsApp bills
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#F5CC18]" /> Switch to Light Mode
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" /> Switch to Dark Mode
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Store Name *</label>
              <input
                type="text"
                value={form.shopName}
                onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Tagline</label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Owner Name</label>
              <input
                type="text"
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phone Number</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Store Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">GSTIN</label>
              <input
                type="text"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                placeholder="08AABCD4821F1Z5"
                className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Shop Address</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">City, State &amp; PIN</label>
              <input
                type="text"
                value={form.cityStatePin}
                onChange={(e) => setForm({ ...form, cityStatePin: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
              />
            </div>
          </div>

          {/* GST vs Non-GST Compliance Toggle */}
          <div className="p-4 rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold">Default Billing Tax Mode</div>
              <p className="text-xs text-gray-500 mt-0.5">
                When GST mode is enabled, invoices show GSTIN and CGST/SGST tax breakdown. When
                disabled, clean Non-GST Retail Receipts are generated.
              </p>
            </div>
            <div className="inline-flex items-center p-1 rounded-xl bg-gray-200 dark:bg-[#111827] shrink-0">
              <button
                type="button"
                onClick={() => setForm({ ...form, gstEnabled: true })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  form.gstEnabled
                    ? 'bg-[#F5CC18] text-[#111827]'
                    : 'text-gray-600 dark:text-gray-400'
                }`}
              >
                GST Enabled
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, gstEnabled: false })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  !form.gstEnabled
                    ? 'bg-[#F5CC18] text-[#111827]'
                    : 'text-gray-600 dark:text-gray-400'
                }`}
              >
                Non-GST Receipt
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Invoice Prefix</label>
              <input
                type="text"
                value={form.invoicePrefix}
                onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Default Low-Stock Alert Threshold (pcs)
              </label>
              <input
                type="number"
                min={0}
                value={form.defaultLowStockThreshold}
                onChange={(e) =>
                  setForm({
                    ...form,
                    defaultLowStockThreshold: Math.max(0, parseInt(e.target.value, 10) || 0),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Invoice Footer Terms</label>
              <textarea
                rows={2}
                value={form.invoiceFooterNote}
                onChange={(e) => setForm({ ...form, invoiceFooterNote: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
              />
            </div>
          </div>
        </div>

        {/* WhatsApp Message Templates */}
        <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-6 space-y-4">
          <div>
            <h2 className="font-display font-bold text-base">WhatsApp Message Templates</h2>
            <p className="text-xs text-gray-500">
              Available placeholders:{' '}
              <span className="font-mono">
                {'{customer} {shop} {invoice} {date} {items} {total} {paid} {balance}'}
              </span>
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Invoice Share Template (wa.me)
              </label>
              <textarea
                rows={5}
                value={form.whatsappInvoiceTemplate}
                onChange={(e) => setForm({ ...form, whatsappInvoiceTemplate: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Pending Due Reminder Template
              </label>
              <textarea
                rows={3}
                value={form.whatsappDueTemplate}
                onChange={(e) => setForm({ ...form, whatsappDueTemplate: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] text-[#111827] text-xs font-extrabold cursor-pointer"
            >
              <Save className="w-4 h-4" /> Save All Settings
            </button>
          </div>
        </div>
      </form>

      {/* JSON Backup, Restore & Reset Demo Data */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-6 space-y-4">
        <div>
          <h2 className="font-display font-bold text-base">Database Backup, Restore &amp; Reset</h2>
          <p className="text-xs text-gray-500">
            Export a full JSON snapshot of all products, variants, invoices, customers, suppliers,
            purchases, returns, expenses, and settings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111827] dark:bg-[#F5CC18] text-white dark:text-[#111827] text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Full JSON Backup
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleRestoreFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-bold hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Restore from JSON File
          </button>

          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-bold hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer ml-auto"
          >
            <RotateCcw className="w-4 h-4" />
            Reset Demo Data
          </button>
        </div>

        {confirmReset && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-red-800 dark:text-red-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                This will replace your current local data with the fresh sample dataset for MR.
                DEVAL GARMENTS. Download a JSON backup first if you want to keep your changes.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setConfirmReset(false);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
              >
                Yes, Reset Data
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
