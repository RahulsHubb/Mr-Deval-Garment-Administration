import { Invoice, StoreSettings } from '../types/store';

export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 2,
  }).format(safe);
  return formatted;
}

export function formatNumberIN(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN').format(safe);
}

export function formatDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function toInputDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function generateInvoiceNumber(existingInvoices: Invoice[], prefix = 'INV'): string {
  const year = new Date().getFullYear();
  const pattern = `${prefix}-${year}-`;
  let maxSeq = 1000;
  for (const inv of existingInvoices) {
    if (inv.invoiceNumber.startsWith(pattern)) {
      const num = parseInt(inv.invoiceNumber.slice(pattern.length), 10);
      if (!Number.isNaN(num) && num > maxSeq) {
        maxSeq = num;
      }
    }
  }
  return `${pattern}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function exportToCSV(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]): void {
  const escapeCell = (val: string | number | boolean | null | undefined): string => {
    const str = val === null || val === undefined ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function cleanIndianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.startsWith('91') && digits.length === 12) return digits;
  return digits;
}

export function buildWhatsAppInvoiceUrl(invoice: Invoice, settings: StoreSettings): string {
  const itemLines = invoice.items
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.productName} (${item.size}/${item.colour}) x${item.quantity} = ${formatINR(item.lineTotal)}`
    )
    .join('\n');

  const template = settings.whatsappInvoiceTemplate ||
    'Hello {customer}, thank you for shopping at {shop}!\n\nInvoice: {invoice}\nDate: {date}\n\nItems:\n{items}\n\nGrand Total: {total}\nPaid: {paid}\nBalance Due: {balance}\n\nVisit again!';

  const message = template
    .replaceAll('{customer}', invoice.customerName || 'Valued Customer')
    .replaceAll('{shop}', settings.shopName)
    .replaceAll('{invoice}', invoice.invoiceNumber)
    .replaceAll('{date}', formatDate(invoice.date))
    .replaceAll('{items}', itemLines)
    .replaceAll('{total}', formatINR(invoice.grandTotal))
    .replaceAll('{paid}', formatINR(invoice.amountPaid))
    .replaceAll('{balance}', formatINR(invoice.balanceDue));

  const targetPhone = cleanIndianPhone(invoice.customerMobile || '');
  const base = targetPhone ? `https://wa.me/${targetPhone}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppDueReminderUrl(
  customerName: string,
  phone: string,
  balance: number,
  settings: StoreSettings
): string {
  const template = settings.whatsappDueTemplate ||
    'Hello {customer}, this is a gentle reminder from {shop} regarding your pending balance of {balance}. Thank you!';
  const message = template
    .replaceAll('{customer}', customerName)
    .replaceAll('{shop}', settings.shopName)
    .replaceAll('{balance}', formatINR(balance));

  const targetPhone = cleanIndianPhone(phone);
  const base = targetPhone ? `https://wa.me/${targetPhone}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(message)}`;
}
