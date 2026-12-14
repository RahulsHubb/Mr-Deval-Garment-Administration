import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  Customer,
  Expense,
  Invoice,
  NavTab,
  Product,
  PurchaseBill,
  ReturnRecord,
  StockAdjustment,
  StoreDatabase,
  StoreSettings,
  Supplier,
} from '../types/store';
import { createSeedDatabase, DEFAULT_SETTINGS } from '../data/seedData';
import { generateId, generateInvoiceNumber } from '../utils/format';

const DB_STORAGE_KEY = 'mdg_pos_db_v1';
const AUTH_STORAGE_KEY = 'mdg_pos_auth_v1';
const THEME_STORAGE_KEY = 'mdg_pos_theme_v1';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface StoreContextValue {
  db: StoreDatabase;
  isAuthenticated: boolean;
  adminEmail: string;
  login: (email: string) => void;
  logout: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  toasts: ToastItem[];
  notify: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  // Invoice Modal
  previewInvoice: Invoice | null;
  previewDuplicate: boolean;
  openInvoicePreview: (invoiceId: string, duplicate?: boolean) => void;
  closeInvoicePreview: () => void;
  // Actions
  createInvoice: (payload: Omit<Invoice, 'id' | 'invoiceNumber'>) => Invoice;
  collectInvoicePayment: (invoiceId: string, amount: number, mode: 'cash' | 'upi' | 'card') => void;
  saveProduct: (product: Omit<Product, 'id' | 'createdAt'> & { id?: string; createdAt?: string }) => Product;
  deleteProduct: (productId: string) => void;
  adjustStock: (params: {
    productId: string;
    variantId: string;
    type: StockAdjustment['type'];
    quantityChange: number;
    note: string;
  }) => void;
  saveCustomer: (customer: Omit<Customer, 'id' | 'createdAt'> & { id?: string; createdAt?: string }) => Customer;
  deleteCustomer: (customerId: string) => void;
  toggleCustomerOptIn: (customerId: string) => void;
  saveSupplier: (supplier: Omit<Supplier, 'id' | 'createdAt'> & { id?: string; createdAt?: string }) => Supplier;
  deleteSupplier: (supplierId: string) => void;
  createPurchaseBill: (bill: Omit<PurchaseBill, 'id'>) => PurchaseBill;
  payPurchaseDue: (billId: string, amount: number) => void;
  createReturnRecord: (record: Omit<ReturnRecord, 'id' | 'returnNumber'>) => ReturnRecord;
  addExpense: (expense: Omit<Expense, 'id'>) => void;
  deleteExpense: (expenseId: string) => void;
  updateSettings: (settings: StoreSettings) => void;
  restoreDatabase: (rawJson: string) => { ok: boolean; error?: string };
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function loadInitialDb(): StoreDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
      if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.invoices)) {
        return {
          version: parsed.version ?? 1,
          products: parsed.products,
          stockAdjustments: parsed.stockAdjustments ?? [],
          customers: parsed.customers ?? [],
          invoices: parsed.invoices,
          suppliers: parsed.suppliers ?? [],
          purchases: parsed.purchases ?? [],
          returns: parsed.returns ?? [],
          expenses: parsed.expenses ?? [],
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
        };
      }
    }
  } catch {
    // Fallback to seed data if storage is corrupted
  }
  const seed = createSeedDatabase();
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seed));
  } catch {
    // Ignore quota errors
  }
  return seed;
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<StoreDatabase>(loadInitialDb);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTH_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [adminEmail, setAdminEmail] = useState<string>('admin@mrdevalgarments.in');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === 'dark' || stored === 'light') return stored;
    } catch {
      // ignore
    }
    return 'light';
  });
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [previewInvoiceId, setPreviewInvoiceId] = useState<string | null>(null);
  const [previewDuplicate, setPreviewDuplicate] = useState<boolean>(false);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Persist DB to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // ignore
    }
  }, [db]);

  const notify = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const login = useCallback((email: string) => {
    setAdminEmail(email || 'admin@mrdevalgarments.in');
    setIsAuthenticated(true);
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, 'true');
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(() => {
    setIsAuthenticated(false);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const openInvoicePreview = useCallback((invoiceId: string, duplicate = false) => {
    setPreviewInvoiceId(invoiceId);
    setPreviewDuplicate(duplicate);
  }, []);

  const closeInvoicePreview = useCallback(() => {
    setPreviewInvoiceId(null);
    setPreviewDuplicate(false);
  }, []);

  const previewInvoice = previewInvoiceId
    ? db.invoices.find((i) => i.id === previewInvoiceId) ?? null
    : null;

  const createInvoice = useCallback(
    (payload: Omit<Invoice, 'id' | 'invoiceNumber'>): Invoice => {
      let created!: Invoice;
      setDb((prev) => {
        const invoiceNumber = generateInvoiceNumber(prev.invoices, prev.settings.invoicePrefix || 'INV');
        created = {
          ...payload,
          id: generateId('inv'),
          invoiceNumber,
        };

        // Deduct variant stock quantities
        const updatedProducts = prev.products.map((product) => {
          const matchingItems = payload.items.filter((i) => i.productId === product.id);
          if (matchingItems.length === 0) return product;
          return {
            ...product,
            variants: product.variants.map((variant) => {
              const soldQty = matchingItems
                .filter((i) => i.variantId === variant.id)
                .reduce((sum, i) => sum + i.quantity, 0);
              if (soldQty === 0) return variant;
              return { ...variant, stock: Math.max(0, variant.stock - soldQty) };
            }),
          };
        });

        return {
          ...prev,
          products: updatedProducts,
          invoices: [created, ...prev.invoices],
        };
      });
      notify(`Invoice ${created.invoiceNumber} generated & stock updated`);
      return created;
    },
    [notify]
  );

  const collectInvoicePayment = useCallback(
    (invoiceId: string, amount: number, mode: 'cash' | 'upi' | 'card') => {
      if (amount <= 0) return;
      setDb((prev) => ({
        ...prev,
        invoices: prev.invoices.map((inv) => {
          if (inv.id !== invoiceId) return inv;
          const applied = Math.min(amount, inv.balanceDue);
          const newPaid = inv.amountPaid + applied;
          const newDue = Math.max(0, inv.grandTotal - newPaid);
          const newBreakdown = {
            ...inv.paymentBreakdown,
            [mode]: inv.paymentBreakdown[mode] + applied,
          };
          const modesUsed = [
            newBreakdown.cash > 0,
            newBreakdown.upi > 0,
            newBreakdown.card > 0,
          ].filter(Boolean).length;

          return {
            ...inv,
            amountPaid: newPaid,
            balanceDue: newDue,
            paymentBreakdown: newBreakdown,
            paymentMethod: modesUsed > 1 ? 'Split' : inv.paymentMethod,
            status: newDue === 0 ? 'Paid' : 'Partial',
          };
        }),
      }));
      notify('Payment recorded and balance updated');
    },
    [notify]
  );

  const saveProduct = useCallback(
    (productInput: Omit<Product, 'id' | 'createdAt'> & { id?: string; createdAt?: string }): Product => {
      const saved: Product = {
        ...productInput,
        id: productInput.id || generateId('prod'),
        createdAt: productInput.createdAt || new Date().toISOString(),
      };
      setDb((prev) => {
        const exists = prev.products.some((p) => p.id === saved.id);
        return {
          ...prev,
          products: exists
            ? prev.products.map((p) => (p.id === saved.id ? saved : p))
            : [saved, ...prev.products],
        };
      });
      notify(productInput.id ? 'Product updated successfully' : 'New product added to inventory');
      return saved;
    },
    [notify]
  );

  const deleteProduct = useCallback(
    (productId: string) => {
      setDb((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== productId),
      }));
      notify('Product removed from inventory', 'info');
    },
    [notify]
  );

  const adjustStock = useCallback(
    (params: {
      productId: string;
      variantId: string;
      type: StockAdjustment['type'];
      quantityChange: number;
      note: string;
    }) => {
      setDb((prev) => {
        const product = prev.products.find((p) => p.id === params.productId);
        const variant = product?.variants.find((v) => v.id === params.variantId);
        if (!product || !variant) return prev;

        const adjustment: StockAdjustment = {
          id: generateId('adj'),
          date: new Date().toISOString(),
          productId: product.id,
          productName: product.name,
          variantId: variant.id,
          size: variant.size,
          colour: variant.colour,
          type: params.type,
          quantityChange: params.quantityChange,
          note: params.note,
        };

        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id !== product.id
              ? p
              : {
                  ...p,
                  variants: p.variants.map((v) =>
                    v.id !== variant.id
                      ? v
                      : { ...v, stock: Math.max(0, v.stock + params.quantityChange) }
                  ),
                }
          ),
          stockAdjustments: [adjustment, ...prev.stockAdjustments],
        };
      });
      notify('Variant stock adjustment recorded');
    },
    [notify]
  );

  const saveCustomer = useCallback(
    (customerInput: Omit<Customer, 'id' | 'createdAt'> & { id?: string; createdAt?: string }): Customer => {
      const saved: Customer = {
        ...customerInput,
        id: customerInput.id || generateId('cust'),
        createdAt: customerInput.createdAt || new Date().toISOString(),
      };
      setDb((prev) => {
        const exists = prev.customers.some((c) => c.id === saved.id);
        return {
          ...prev,
          customers: exists
            ? prev.customers.map((c) => (c.id === saved.id ? saved : c))
            : [saved, ...prev.customers],
        };
      });
      notify(customerInput.id ? 'Customer profile updated' : 'New customer saved to CRM');
      return saved;
    },
    [notify]
  );

  const deleteCustomer = useCallback(
    (customerId: string) => {
      setDb((prev) => ({
        ...prev,
        customers: prev.customers.filter((c) => c.id !== customerId),
      }));
      notify('Customer deleted', 'info');
    },
    [notify]
  );

  const toggleCustomerOptIn = useCallback((customerId: string) => {
    setDb((prev) => ({
      ...prev,
      customers: prev.customers.map((c) =>
        c.id === customerId ? { ...c, whatsappOptIn: !c.whatsappOptIn } : c
      ),
    }));
  }, []);

  const saveSupplier = useCallback(
    (supplierInput: Omit<Supplier, 'id' | 'createdAt'> & { id?: string; createdAt?: string }): Supplier => {
      const saved: Supplier = {
        ...supplierInput,
        id: supplierInput.id || generateId('sup'),
        createdAt: supplierInput.createdAt || new Date().toISOString(),
      };
      setDb((prev) => {
        const exists = prev.suppliers.some((s) => s.id === saved.id);
        return {
          ...prev,
          suppliers: exists
            ? prev.suppliers.map((s) => (s.id === saved.id ? saved : s))
            : [saved, ...prev.suppliers],
        };
      });
      notify(supplierInput.id ? 'Supplier updated' : 'New supplier added');
      return saved;
    },
    [notify]
  );

  const deleteSupplier = useCallback(
    (supplierId: string) => {
      setDb((prev) => ({
        ...prev,
        suppliers: prev.suppliers.filter((s) => s.id !== supplierId),
      }));
      notify('Supplier removed', 'info');
    },
    [notify]
  );

  const createPurchaseBill = useCallback(
    (billInput: Omit<PurchaseBill, 'id'>): PurchaseBill => {
      const created: PurchaseBill = {
        ...billInput,
        id: generateId('pur'),
      };
      setDb((prev) => {
        // Automatically restock purchased variants
        const updatedProducts = prev.products.map((product) => {
          const matching = billInput.items.filter((i) => i.productId === product.id);
          if (matching.length === 0) return product;
          return {
            ...product,
            variants: product.variants.map((variant) => {
              const addedQty = matching
                .filter((i) => i.variantId === variant.id)
                .reduce((s, i) => s + i.quantity, 0);
              if (addedQty === 0) return variant;
              return { ...variant, stock: variant.stock + addedQty };
            }),
          };
        });

        const newAdjustments: StockAdjustment[] = billInput.items.map((item) => ({
          id: generateId('adj'),
          date: billInput.date,
          productId: item.productId,
          productName: item.productName,
          variantId: item.variantId,
          size: item.size,
          colour: item.colour,
          type: 'Restock',
          quantityChange: item.quantity,
          note: `Purchase Bill ${billInput.billNumber} (${billInput.supplierName})`,
        }));

        return {
          ...prev,
          products: updatedProducts,
          purchases: [created, ...prev.purchases],
          stockAdjustments: [...newAdjustments, ...prev.stockAdjustments],
        };
      });
      notify(`Purchase bill ${created.billNumber} saved & variant stock updated`);
      return created;
    },
    [notify]
  );

  const payPurchaseDue = useCallback(
    (billId: string, amount: number) => {
      if (amount <= 0) return;
      setDb((prev) => ({
        ...prev,
        purchases: prev.purchases.map((bill) => {
          if (bill.id !== billId) return bill;
          const applied = Math.min(amount, bill.balanceDue);
          return {
            ...bill,
            amountPaid: bill.amountPaid + applied,
            balanceDue: Math.max(0, bill.balanceDue - applied),
          };
        }),
      }));
      notify('Supplier payment recorded');
    },
    [notify]
  );

  const createReturnRecord = useCallback(
    (recordInput: Omit<ReturnRecord, 'id' | 'returnNumber'>): ReturnRecord => {
      let created!: ReturnRecord;
      setDb((prev) => {
        const year = new Date().getFullYear();
        const nextNum = String(prev.returns.length + 1).padStart(3, '0');
        created = {
          ...recordInput,
          id: generateId('ret'),
          returnNumber: `RET-${year}-${nextNum}`,
        };

        // 1. Restock returned items if Good; deduct exchange replacement items
        const adjustments: StockAdjustment[] = [];
        const updatedProducts = prev.products.map((product) => {
          const retMatches = recordInput.returnedItems.filter((r) => r.productId === product.id);
          const excMatches = recordInput.exchangeItems.filter((e) => e.productId === product.id);
          if (retMatches.length === 0 && excMatches.length === 0) return product;

          return {
            ...product,
            variants: product.variants.map((variant) => {
              let delta = 0;
              for (const r of retMatches) {
                if (r.variantId === variant.id) {
                  if (r.condition === 'Good') {
                    delta += r.quantity;
                    adjustments.push({
                      id: generateId('adj'),
                      date: recordInput.date,
                      productId: product.id,
                      productName: product.name,
                      variantId: variant.id,
                      size: variant.size,
                      colour: variant.colour,
                      type: 'Return Restock',
                      quantityChange: r.quantity,
                      note: `Good condition return (${created.returnNumber} / ${recordInput.invoiceNumber})`,
                    });
                  } else {
                    adjustments.push({
                      id: generateId('adj'),
                      date: recordInput.date,
                      productId: product.id,
                      productName: product.name,
                      variantId: variant.id,
                      size: variant.size,
                      colour: variant.colour,
                      type: 'Damaged',
                      quantityChange: 0,
                      note: `Damaged return (${r.quantity} pcs, not restocked) — ${created.returnNumber}`,
                    });
                  }
                }
              }
              for (const e of excMatches) {
                if (e.variantId === variant.id) {
                  delta -= e.quantity;
                }
              }
              if (delta === 0) return variant;
              return { ...variant, stock: Math.max(0, variant.stock + delta) };
            }),
          };
        });

        // 2. Adjust the original invoice so returned products do not inflate total sales, taxes, COGS, or customer dues
        const updatedInvoices = prev.invoices.map((inv) => {
          if (inv.id !== recordInput.invoiceId) return inv;

          // Reduce quantities of returned items (remove line if qty reaches 0)
          const remainingItems = inv.items
            .map((item) => {
              const returnedQty = recordInput.returnedItems
                .filter((r) => r.invoiceItemId === item.id)
                .reduce((sum, r) => sum + r.quantity, 0);
              if (returnedQty <= 0) return item;

              const newQty = Math.max(0, item.quantity - returnedQty);
              if (newQty === 0) return null;

              const ratio = newQty / item.quantity;
              const newDiscountAmount = +(item.discountAmount * ratio).toFixed(2);
              const newLineTotal = Math.max(
                0,
                +(item.sellingPrice * newQty - newDiscountAmount).toFixed(2)
              );
              const newTaxable = inv.isGstBill
                ? +(newLineTotal / (1 + item.gstRate / 100)).toFixed(2)
                : newLineTotal;
              const newTax = inv.isGstBill ? +(newLineTotal - newTaxable).toFixed(2) : 0;
              const newCgst = +(newTax / 2).toFixed(2);
              const newSgst = +(newTax - newCgst).toFixed(2);

              return {
                ...item,
                quantity: newQty,
                discountAmount: newDiscountAmount,
                lineTotal: newLineTotal,
                taxableAmount: newTaxable,
                cgstAmount: newCgst,
                sgstAmount: newSgst,
              };
            })
            .filter((item): item is NonNullable<typeof item> => item !== null);

          // Add replacement exchange items onto the adjusted invoice
          const addedExchangeItems = recordInput.exchangeItems.map((ex) => {
            const prod = prev.products.find((p) => p.id === ex.productId);
            const gstRate = inv.isGstBill ? (prod?.gstRate ?? 0) : 0;
            const lineTotal = +(ex.unitPrice * ex.quantity).toFixed(2);
            const taxableAmount = inv.isGstBill
              ? +(lineTotal / (1 + gstRate / 100)).toFixed(2)
              : lineTotal;
            const tax = inv.isGstBill ? +(lineTotal - taxableAmount).toFixed(2) : 0;
            const cgst = +(tax / 2).toFixed(2);
            const sgst = +(tax - cgst).toFixed(2);

            return {
              id: generateId('ex-ii'),
              productId: ex.productId,
              productName: ex.productName,
              sku: prod?.sku || 'EXCH',
              variantId: ex.variantId,
              size: ex.size,
              colour: ex.colour,
              quantity: ex.quantity,
              mrp: prod?.mrp ?? ex.unitPrice,
              sellingPrice: ex.unitPrice,
              purchaseCost: prod?.purchaseCost ?? 0,
              discountType: 'flat' as const,
              discountValue: 0,
              discountAmount: 0,
              gstRate,
              taxableAmount,
              cgstAmount: cgst,
              sgstAmount: sgst,
              lineTotal,
            };
          });

          const newItems = [...remainingItems, ...addedExchangeItems];
          const newSubtotal = newItems.reduce((s, i) => s + i.sellingPrice * i.quantity, 0);
          const newItemDiscountTotal = +newItems
            .reduce((s, i) => s + i.discountAmount, 0)
            .toFixed(2);
          const afterItemDisc = newItems.reduce((s, i) => s + i.lineTotal, 0);

          // Adjust bill-level discount proportionally so it never exceeds remaining items
          const oldAfterItemDisc = inv.items.reduce((s, i) => s + i.lineTotal, 0);
          const newBillDiscountAmount =
            newItems.length === 0
              ? 0
              : inv.billDiscountType === 'percent'
              ? +((afterItemDisc * Math.min(100, inv.billDiscountValue)) / 100).toFixed(2)
              : oldAfterItemDisc > 0
              ? Math.min(
                  afterItemDisc,
                  +((inv.billDiscountAmount * afterItemDisc) / oldAfterItemDisc).toFixed(2)
                )
              : 0;

          const newGrandTotal = Math.max(0, Math.round(afterItemDisc - newBillDiscountAmount));
          const billFactor = afterItemDisc > 0 ? newGrandTotal / afterItemDisc : 1;
          const newTaxableTotal = inv.isGstBill
            ? +newItems.reduce((s, i) => s + i.taxableAmount * billFactor, 0).toFixed(2)
            : newGrandTotal;
          const newTaxTotal = inv.isGstBill ? +(newGrandTotal - newTaxableTotal).toFixed(2) : 0;
          const newCgstTotal = +(newTaxTotal / 2).toFixed(2);
          const newSgstTotal = +(newTaxTotal - newCgstTotal).toFixed(2);

          // Adjust payment amounts & breakdown
          let newAmountPaid = inv.amountPaid;
          const newBreakdown = { ...inv.paymentBreakdown };
          const modeKey: 'cash' | 'upi' | 'card' =
            recordInput.refundMode === 'UPI' ? 'upi' : 'cash';

          if (recordInput.netAdjustment > 0) {
            // Customer paid extra difference on exchange
            newAmountPaid = Math.min(newGrandTotal, inv.amountPaid + recordInput.netAdjustment);
            newBreakdown[modeKey] = +(newBreakdown[modeKey] + recordInput.netAdjustment).toFixed(2);
          } else {
            // Refund or lower-value exchange: cap paid at newGrandTotal
            const excessPaid = Math.max(0, inv.amountPaid - newGrandTotal);
            newAmountPaid = Math.min(inv.amountPaid, newGrandTotal);
            if (excessPaid > 0) {
              let remainingRefund = excessPaid;
              for (const key of [modeKey, 'cash', 'upi', 'card'] as const) {
                if (remainingRefund <= 0) break;
                const deduct = Math.min(newBreakdown[key], remainingRefund);
                newBreakdown[key] = +(newBreakdown[key] - deduct).toFixed(2);
                remainingRefund = +(remainingRefund - deduct).toFixed(2);
              }
            }
          }

          const newBalanceDue = Math.max(0, Math.round(newGrandTotal - newAmountPaid));
          const newStatus: Invoice['status'] =
            newItems.length === 0 && newGrandTotal === 0
              ? 'Returned'
              : newBalanceDue === 0
              ? 'Paid'
              : newAmountPaid > 0
              ? 'Partial'
              : 'Due';

          const prevReturned = inv.returnedAmount ?? 0;
          const adjustmentNote = `${recordInput.resolution} (${created.returnNumber}) adjusted on ${new Date(
            recordInput.date
          ).toLocaleDateString('en-IN')}`;

          return {
            ...inv,
            items: newItems,
            subtotal: newSubtotal,
            itemDiscountTotal: newItemDiscountTotal,
            billDiscountAmount: newBillDiscountAmount,
            taxableTotal: newTaxableTotal,
            cgstTotal: newCgstTotal,
            sgstTotal: newSgstTotal,
            taxTotal: newTaxTotal,
            grandTotal: newGrandTotal,
            paymentBreakdown: newBreakdown,
            amountPaid: newAmountPaid,
            balanceDue: newBalanceDue,
            status: newStatus,
            returnedAmount: +(prevReturned + recordInput.returnValue).toFixed(2),
            returnAdjustmentNote: inv.returnAdjustmentNote
              ? `${inv.returnAdjustmentNote} · ${adjustmentNote}`
              : adjustmentNote,
          };
        });

        return {
          ...prev,
          products: updatedProducts,
          invoices: updatedInvoices,
          returns: [created, ...prev.returns],
          stockAdjustments: [...adjustments, ...prev.stockAdjustments],
        };
      });
      notify(`${recordInput.resolution} ${created.returnNumber} processed — invoice, sales & stock updated`);
      return created;
    },
    [notify]
  );

  const addExpense = useCallback(
    (expenseInput: Omit<Expense, 'id'>) => {
      const created: Expense = {
        ...expenseInput,
        id: generateId('exp'),
      };
      setDb((prev) => ({
        ...prev,
        expenses: [created, ...prev.expenses],
      }));
      notify('Expense recorded');
    },
    [notify]
  );

  const deleteExpense = useCallback(
    (expenseId: string) => {
      setDb((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== expenseId),
      }));
      notify('Expense removed', 'info');
    },
    [notify]
  );

  const updateSettings = useCallback(
    (settings: StoreSettings) => {
      setDb((prev) => ({ ...prev, settings }));
      notify('Store settings saved');
    },
    [notify]
  );

  const restoreDatabase = useCallback(
    (rawJson: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(rawJson) as Partial<StoreDatabase>;
        if (!parsed || !Array.isArray(parsed.products) || !Array.isArray(parsed.invoices)) {
          return { ok: false, error: 'Invalid backup file: missing products or invoices data.' };
        }
        const hydrated: StoreDatabase = {
          version: parsed.version ?? 1,
          products: parsed.products,
          stockAdjustments: parsed.stockAdjustments ?? [],
          customers: parsed.customers ?? [],
          invoices: parsed.invoices,
          suppliers: parsed.suppliers ?? [],
          purchases: parsed.purchases ?? [],
          returns: parsed.returns ?? [],
          expenses: parsed.expenses ?? [],
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
        };
        setDb(hydrated);
        notify('Full database restored from JSON backup');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Unable to parse JSON file. Please select a valid backup.' };
      }
    },
    [notify]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedDatabase();
    setDb(fresh);
    notify('Demo dataset restored to initial state', 'info');
  }, [notify]);

  return (
    <StoreContext.Provider
      value={{
        db,
        isAuthenticated,
        adminEmail,
        login,
        logout,
        theme,
        toggleTheme,
        activeTab,
        setActiveTab,
        toasts,
        notify,
        dismissToast,
        previewInvoice,
        previewDuplicate,
        openInvoicePreview,
        closeInvoicePreview,
        createInvoice,
        collectInvoicePayment,
        saveProduct,
        deleteProduct,
        adjustStock,
        saveCustomer,
        deleteCustomer,
        toggleCustomerOptIn,
        saveSupplier,
        deleteSupplier,
        createPurchaseBill,
        payPurchaseDue,
        createReturnRecord,
        addExpense,
        deleteExpense,
        updateSettings,
        restoreDatabase,
        resetDemoData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
