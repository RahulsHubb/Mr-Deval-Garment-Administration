export type CategoryType = "Men's Wear" | "Women's Wear" | "Girls' Wear";

export const CATEGORIES: CategoryType[] = [
  "Men's Wear",
  "Women's Wear",
  "Girls' Wear",
];

export const SUBCATEGORIES: Record<CategoryType, string[]> = {
  "Men's Wear": [
    'Shirts',
    'T-Shirts',
    'Jeans',
    'Trousers',
    'Track Pants',
    'Jackets',
    'Blazers',
    'Suits',
  ],
  "Women's Wear": [
    'Kurtis',
    'Dresses',
    'Shararas',
    'Suits',
    'Jeans',
    'Trousers',
    'T-Shirts',
    'Jackets',
  ],
  "Girls' Wear": [
    'Frocks',
    'Dresses',
    'Kurtis',
    'Shararas',
    'T-Shirts',
    'Jeans',
    'Track Pants',
    'Jackets',
  ],
};

export const STANDARD_SIZES = ['S', 'M', 'L', 'XL', 'XXL', '3XL'] as const;

export interface ProductVariant {
  id: string;
  size: string; // S, M, L, XL, XXL, 3XL, or Custom
  colour: string;
  stock: number;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  category: CategoryType;
  subcategory: string;
  brand: string;
  fabric: string;
  supplierId: string;
  purchaseCost: number;
  mrp: number;
  sellingPrice: number;
  gstRate: number; // e.g., 5 or 12
  lowStockThreshold: number;
  variants: ProductVariant[];
  createdAt: string;
}

export interface StockAdjustment {
  id: string;
  date: string;
  productId: string;
  productName: string;
  variantId: string;
  size: string;
  colour: string;
  type: 'Restock' | 'Damaged' | 'Audit Correction' | 'Return Restock';
  quantityChange: number; // positive or negative
  note: string;
}

export interface Customer {
  id: string;
  name: string;
  mobile: string;
  whatsapp: string;
  email: string;
  address: string;
  pinCode: string;
  dob: string;
  anniversary: string;
  whatsappOptIn: boolean;
  notes: string;
  createdAt: string;
}

export interface InvoiceItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  variantId: string;
  size: string;
  colour: string;
  quantity: number;
  mrp: number;
  sellingPrice: number;
  purchaseCost: number;
  discountType: 'flat' | 'percent';
  discountValue: number;
  discountAmount: number;
  gstRate: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  lineTotal: number;
}

export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Split';

export interface PaymentBreakdown {
  cash: number;
  upi: number;
  card: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string; // INV-YYYY-XXXX
  date: string; // ISO string
  customerId: string | null; // null = Walk-in
  customerName: string;
  customerMobile: string;
  customerAddress: string;
  isGstBill: boolean;
  items: InvoiceItem[];
  subtotal: number; // sum of sellingPrice * qty before discounts
  itemDiscountTotal: number;
  billDiscountType: 'flat' | 'percent';
  billDiscountValue: number;
  billDiscountAmount: number;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  taxTotal: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  paymentBreakdown: PaymentBreakdown;
  amountPaid: number;
  balanceDue: number;
  status: 'Paid' | 'Partial' | 'Due' | 'Returned';
  returnedAmount?: number;
  returnAdjustmentNote?: string;
  notes: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  mobile: string;
  email: string;
  gstin: string;
  address: string;
  city: string;
  notes: string;
  createdAt: string;
}

export interface PurchaseItem {
  productId: string;
  productName: string;
  variantId: string;
  size: string;
  colour: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
}

export interface PurchaseBill {
  id: string;
  billNumber: string;
  date: string;
  supplierId: string;
  supplierName: string;
  items: PurchaseItem[];
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  paymentMethod: 'Cash' | 'UPI' | 'Bank Transfer' | 'Credit';
  notes: string;
}

export type ReturnCondition = 'Good' | 'Damaged';
export type ReturnResolution = 'Refund' | 'Exchange';

export interface ReturnItemEntry {
  invoiceItemId: string;
  productId: string;
  productName: string;
  variantId: string;
  size: string;
  colour: string;
  quantity: number;
  unitRefundValue: number;
  condition: ReturnCondition;
}

export interface ExchangeItemEntry {
  productId: string;
  productName: string;
  variantId: string;
  size: string;
  colour: string;
  quantity: number;
  unitPrice: number;
}

export interface ReturnRecord {
  id: string;
  returnNumber: string;
  date: string;
  invoiceId: string;
  invoiceNumber: string;
  customerName: string;
  reason: string;
  resolution: ReturnResolution;
  returnedItems: ReturnItemEntry[];
  exchangeItems: ExchangeItemEntry[];
  returnValue: number;
  exchangeValue: number;
  netAdjustment: number; // positive = customer pays extra, negative = store refunds customer
  refundMode: 'Cash' | 'UPI' | 'Store Credit';
  notes: string;
}

export type ExpenseCategory =
  | 'Shop Rent'
  | 'Electricity'
  | 'Staff Salaries'
  | 'Transport'
  | 'Packaging'
  | 'Marketing'
  | 'Maintenance'
  | 'Miscellaneous';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Shop Rent',
  'Electricity',
  'Staff Salaries',
  'Transport',
  'Packaging',
  'Marketing',
  'Maintenance',
  'Miscellaneous',
];

export interface Expense {
  id: string;
  date: string;
  category: ExpenseCategory;
  title: string;
  amount: number;
  paymentMethod: 'Cash' | 'UPI' | 'Bank Transfer';
  notes: string;
}

export interface StoreSettings {
  shopName: string;
  tagline: string;
  ownerName: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  cityStatePin: string;
  gstin: string;
  gstEnabled: boolean;
  invoicePrefix: string;
  defaultLowStockThreshold: number;
  invoiceFooterNote: string;
  whatsappInvoiceTemplate: string;
  whatsappDueTemplate: string;
}

export interface StoreDatabase {
  version: number;
  products: Product[];
  stockAdjustments: StockAdjustment[];
  customers: Customer[];
  invoices: Invoice[];
  suppliers: Supplier[];
  purchases: PurchaseBill[];
  returns: ReturnRecord[];
  expenses: Expense[];
  settings: StoreSettings;
}

export type NavTab =
  | 'dashboard'
  | 'pos'
  | 'invoices'
  | 'inventory'
  | 'customers'
  | 'purchases'
  | 'returns'
  | 'expenses'
  | 'reports'
  | 'settings';
