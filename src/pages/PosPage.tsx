import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  UserPlus,
  Receipt,
  Check,
  X,
  Barcode,
  Percent,
  IndianRupee,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  CATEGORIES,
  CategoryType,
  InvoiceItem,
  PaymentMethod,
  Product,
  ProductVariant,
} from '../types/store';
import { formatINR, generateId } from '../utils/format';

interface CartLine {
  id: string;
  product: Product;
  variant: ProductVariant;
  quantity: number;
  discountType: 'flat' | 'percent';
  discountValue: number;
}

export const PosPage: React.FC = () => {
  const { db, createInvoice, saveCustomer, openInvoicePreview, notify } = useStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | CategoryType>('All');
  const [pickerProduct, setPickerProduct] = useState<Product | null>(null);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [isGstBill, setIsGstBill] = useState<boolean>(db.settings.gstEnabled);

  // Customer selection / Quick-add
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [showQuickCustomer, setShowQuickCustomer] = useState(false);
  const [quickCustName, setQuickCustName] = useState('');
  const [quickCustMobile, setQuickCustMobile] = useState('');
  const [quickCustAddress, setQuickCustAddress] = useState('');

  // Bill-level discount
  const [billDiscountType, setBillDiscountType] = useState<'flat' | 'percent'>('flat');
  const [billDiscountValue, setBillDiscountValue] = useState<number>(0);

  // Payment State
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [splitCash, setSplitCash] = useState<string>('0');
  const [splitUpi, setSplitUpi] = useState<string>('0');
  const [splitCard, setSplitCard] = useState<string>('0');
  const [isPartialPayment, setIsPartialPayment] = useState<boolean>(false);
  const [partialPaidAmount, setPartialPaidAmount] = useState<string>('');
  const [billNotes, setBillNotes] = useState<string>('');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.products.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.subcategory.toLowerCase().includes(q)
      );
    });
  }, [db.products, searchQuery, selectedCategory]);

  const getQtyInCart = (productId: string, variantId: string) => {
    const existing = cart.find((c) => c.product.id === productId && c.variant.id === variantId);
    return existing ? existing.quantity : 0;
  };

  const addVariantToCart = (product: Product, variant: ProductVariant) => {
    const alreadyInCart = getQtyInCart(product.id, variant.id);
    if (alreadyInCart >= variant.stock) {
      notify(`Only ${variant.stock} pcs available in ${variant.size} / ${variant.colour}`, 'error');
      return;
    }

    setCart((prev) => {
      const idx = prev.findIndex((c) => c.product.id === product.id && c.variant.id === variant.id);
      if (idx >= 0) {
        return prev.map((line, i) =>
          i === idx ? { ...line, quantity: line.quantity + 1 } : line
        );
      }
      return [
        ...prev,
        {
          id: generateId('line'),
          product,
          variant,
          quantity: 1,
          discountType: 'flat',
          discountValue: 0,
        },
      ];
    });
    setPickerProduct(null);
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    const exact = db.products.find(
      (p) => p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q
    );
    if (exact) {
      e.preventDefault();
      const inStockVariants = exact.variants.filter((v) => v.stock > 0);
      if (inStockVariants.length === 1) {
        addVariantToCart(exact, inStockVariants[0]);
        setSearchQuery('');
      } else {
        setPickerProduct(exact);
      }
    }
  };

  const updateCartQty = (lineId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.id !== lineId) return line;
          const nextQty = line.quantity + delta;
          if (nextQty > line.variant.stock) {
            notify(`Max available stock is ${line.variant.stock} pcs`, 'error');
            return line;
          }
          return { ...line, quantity: nextQty };
        })
        .filter((line) => line.quantity > 0)
    );
  };

  const updateCartDiscount = (
    lineId: string,
    discountType: 'flat' | 'percent',
    discountValue: number
  ) => {
    setCart((prev) =>
      prev.map((line) =>
        line.id === lineId
          ? { ...line, discountType, discountValue: Math.max(0, discountValue || 0) }
          : line
      )
    );
  };

  const removeCartLine = (lineId: string) => {
    setCart((prev) => prev.filter((l) => l.id !== lineId));
  };

  // Live Bill Calculations
  const calculations = useMemo(() => {
    const computedItems: InvoiceItem[] = cart.map((line) => {
      const gross = line.product.sellingPrice * line.quantity;
      const rawDisc =
        line.discountType === 'percent'
          ? (gross * Math.min(100, line.discountValue)) / 100
          : line.discountValue;
      const discountAmount = Math.min(gross, +rawDisc.toFixed(2));
      const lineTotal = Math.max(0, +(gross - discountAmount).toFixed(2));
      const gstRate = isGstBill ? line.product.gstRate : 0;
      const taxableAmount = isGstBill
        ? +(lineTotal / (1 + gstRate / 100)).toFixed(2)
        : lineTotal;
      const tax = isGstBill ? +(lineTotal - taxableAmount).toFixed(2) : 0;
      return {
        id: line.id,
        productId: line.product.id,
        productName: line.product.name,
        sku: line.product.sku,
        variantId: line.variant.id,
        size: line.variant.size,
        colour: line.variant.colour,
        quantity: line.quantity,
        mrp: line.product.mrp,
        sellingPrice: line.product.sellingPrice,
        purchaseCost: line.product.purchaseCost,
        discountType: line.discountType,
        discountValue: line.discountValue,
        discountAmount,
        gstRate,
        taxableAmount,
        cgstAmount: +(tax / 2).toFixed(2),
        sgstAmount: +(tax - +(tax / 2).toFixed(2)).toFixed(2),
        lineTotal,
      };
    });

    const subtotal = computedItems.reduce((s, i) => s + i.sellingPrice * i.quantity, 0);
    const itemDiscountTotal = computedItems.reduce((s, i) => s + i.discountAmount, 0);
    const afterItemDisc = computedItems.reduce((s, i) => s + i.lineTotal, 0);

    const rawBillDisc =
      billDiscountType === 'percent'
        ? (afterItemDisc * Math.min(100, billDiscountValue)) / 100
        : billDiscountValue;
    const billDiscountAmount = Math.min(afterItemDisc, +rawBillDisc.toFixed(2));
    const grandTotal = Math.max(0, Math.round(afterItemDisc - billDiscountAmount));

    const billFactor = afterItemDisc > 0 ? grandTotal / afterItemDisc : 1;
    const taxableTotal = isGstBill
      ? +computedItems.reduce((s, i) => s + i.taxableAmount * billFactor, 0).toFixed(2)
      : grandTotal;
    const taxTotal = isGstBill ? +(grandTotal - taxableTotal).toFixed(2) : 0;
    const cgstTotal = +(taxTotal / 2).toFixed(2);
    const sgstTotal = +(taxTotal - cgstTotal).toFixed(2);

    return {
      computedItems,
      subtotal,
      itemDiscountTotal,
      billDiscountAmount,
      taxableTotal,
      cgstTotal,
      sgstTotal,
      taxTotal,
      grandTotal,
    };
  }, [cart, billDiscountType, billDiscountValue, isGstBill]);

  const handleQuickAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickCustName.trim() || !quickCustMobile.trim()) {
      notify('Enter customer name and mobile number', 'error');
      return;
    }
    const created = saveCustomer({
      name: quickCustName.trim(),
      mobile: quickCustMobile.trim(),
      whatsapp: quickCustMobile.trim(),
      email: '',
      address: quickCustAddress.trim(),
      pinCode: '',
      dob: '',
      anniversary: '',
      whatsappOptIn: true,
      notes: 'Added during POS checkout',
    });
    setSelectedCustomerId(created.id);
    setQuickCustName('');
    setQuickCustMobile('');
    setQuickCustAddress('');
    setShowQuickCustomer(false);
  };

  const handleCompleteSale = () => {
    if (cart.length === 0) {
      notify('Add at least one garment to the bill first', 'error');
      return;
    }

    const { grandTotal } = calculations;
    let amountPaid = grandTotal;
    const breakdown = { cash: 0, upi: 0, card: 0 };

    if (paymentMethod === 'Split') {
      const c = Math.max(0, parseFloat(splitCash) || 0);
      const u = Math.max(0, parseFloat(splitUpi) || 0);
      const d = Math.max(0, parseFloat(splitCard) || 0);
      const splitSum = c + u + d;
      if (splitSum <= 0 && !isPartialPayment) {
        notify('Enter split payment amounts for Cash, UPI, or Card', 'error');
        return;
      }
      if (splitSum > grandTotal) {
        notify(`Split total (${formatINR(splitSum)}) exceeds Grand Total (${formatINR(grandTotal)})`, 'error');
        return;
      }
      breakdown.cash = c;
      breakdown.upi = u;
      breakdown.card = d;
      amountPaid = splitSum;
    } else {
      if (isPartialPayment) {
        const parsed = parseFloat(partialPaidAmount);
        amountPaid = Number.isNaN(parsed) ? 0 : Math.min(grandTotal, Math.max(0, parsed));
      } else {
        amountPaid = grandTotal;
      }
      if (paymentMethod === 'Cash') breakdown.cash = amountPaid;
      if (paymentMethod === 'UPI') breakdown.upi = amountPaid;
      if (paymentMethod === 'Card') breakdown.card = amountPaid;
    }

    const balanceDue = Math.max(0, grandTotal - amountPaid);
    if (balanceDue > 0 && !selectedCustomerId) {
      notify('Select or add a customer to record pending balance dues', 'error');
      return;
    }

    const customer = db.customers.find((c) => c.id === selectedCustomerId);
    const created = createInvoice({
      date: new Date().toISOString(),
      customerId: customer ? customer.id : null,
      customerName: customer ? customer.name : 'Walk-in Customer',
      customerMobile: customer ? customer.mobile : '',
      customerAddress: customer
        ? [customer.address, customer.pinCode].filter(Boolean).join(', ')
        : '',
      isGstBill,
      items: calculations.computedItems,
      subtotal: calculations.subtotal,
      itemDiscountTotal: calculations.itemDiscountTotal,
      billDiscountType,
      billDiscountValue,
      billDiscountAmount: calculations.billDiscountAmount,
      taxableTotal: calculations.taxableTotal,
      cgstTotal: calculations.cgstTotal,
      sgstTotal: calculations.sgstTotal,
      taxTotal: calculations.taxTotal,
      grandTotal,
      paymentMethod,
      paymentBreakdown: breakdown,
      amountPaid,
      balanceDue,
      status: balanceDue === 0 ? 'Paid' : amountPaid > 0 ? 'Partial' : 'Due',
      notes: billNotes.trim(),
    });

    // Reset POS Cart for next customer
    setCart([]);
    setBillDiscountValue(0);
    setSplitCash('0');
    setSplitUpi('0');
    setSplitCard('0');
    setIsPartialPayment(false);
    setPartialPaidAmount('');
    setBillNotes('');
    setSelectedCustomerId('');
    openInvoicePreview(created.id);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Product Search & Catalog Grid (7 cols) */}
      <div className="xl:col-span-7 space-y-4">
        {/* Search & Category Controls */}
        <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleBarcodeEnter}
              placeholder="Scan barcode or search by garment name, SKU, brand..."
              className="w-full pl-10 pr-24 py-2.5 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700 text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#F5CC18]"
            />
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-gray-400 absolute right-3 top-1/2 -translate-y-1/2">
              <Barcode className="w-3.5 h-3.5" /> Enter
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(['All', ...CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#F5CC18] text-[#111827]'
                    : 'bg-gray-100 dark:bg-[#0B0F19] text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-10 text-center text-sm text-gray-500">
            No matching garments found. Try clearing your search or category filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3 gap-3.5">
            {filteredProducts.map((product) => {
              const totalStock = product.variants.reduce((s, v) => s + v.stock, 0);
              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={totalStock === 0}
                  onClick={() => setPickerProduct(product)}
                  className={`text-left bg-white dark:bg-[#111827] rounded-xl border p-4 transition-all flex flex-col justify-between ${
                    totalStock === 0
                      ? 'opacity-50 border-gray-200 dark:border-gray-800 cursor-not-allowed'
                      : 'border-gray-200 dark:border-gray-800 hover:border-[#F5CC18] hover:shadow-sm cursor-pointer'
                  }`}
                >
                  <div>
                    <div className="text-[11px] text-gray-500 dark:text-gray-400 flex items-center justify-between gap-2">
                      <span className="truncate">
                        {product.category} · {product.subcategory}
                      </span>
                      <span className="font-mono shrink-0">GST {product.gstRate}%</span>
                    </div>
                    <h3 className="mt-1.5 font-display font-bold text-sm text-[#111827] dark:text-white leading-snug line-clamp-2">
                      {product.name}
                    </h3>
                    <div className="mt-1 text-[11px] font-mono text-gray-400 truncate">
                      {product.sku} · {product.brand}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-800 flex items-end justify-between gap-2">
                    <div>
                      <div className="font-mono text-base font-bold text-[#111827] dark:text-white tabular-nums">
                        {formatINR(product.sellingPrice)}
                      </div>
                      {product.mrp > product.sellingPrice && (
                        <div className="font-mono text-[11px] text-gray-400 line-through tabular-nums">
                          MRP {formatINR(product.mrp)}
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          totalStock === 0
                            ? 'text-red-500'
                            : totalStock <= product.lowStockThreshold
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {totalStock} in stock
                      </span>
                      <div className="text-[11px] text-gray-400">
                        {product.variants.length} variants
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Live Counter Bill Cart & Checkout (5 cols) */}
      <div className="xl:col-span-5 bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden xl:sticky xl:top-20">
        {/* Bill Header & GST Toggle */}
        <div className="px-5 py-4 bg-[#111827] text-white flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-base">Current Counter Bill</h2>
            <p className="text-xs text-gray-400">
              {cart.reduce((s, c) => s + c.quantity, 0)} items selected
            </p>
          </div>
          <div className="inline-flex items-center p-0.5 rounded-lg bg-white/10">
            <button
              type="button"
              onClick={() => setIsGstBill(true)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                isGstBill ? 'bg-[#F5CC18] text-[#111827]' : 'text-gray-300 hover:text-white'
              }`}
            >
              GST Bill
            </button>
            <button
              type="button"
              onClick={() => setIsGstBill(false)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                !isGstBill ? 'bg-[#F5CC18] text-[#111827]' : 'text-gray-300 hover:text-white'
              }`}
            >
              Non-GST
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Customer Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                Customer
              </label>
              <button
                type="button"
                onClick={() => setShowQuickCustomer((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#111827] dark:text-[#F5CC18] hover:underline cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {showQuickCustomer ? 'Cancel' : 'Quick Add Customer'}
              </button>
            </div>

            {!showQuickCustomer ? (
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700 text-[#111827] dark:text-white"
              >
                <option value="">Walk-in Customer</option>
                {db.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.mobile})
                  </option>
                ))}
              </select>
            ) : (
              <form
                onSubmit={handleQuickAddCustomer}
                className="p-3 rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700 space-y-2"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Full Name *"
                    value={quickCustName}
                    onChange={(e) => setQuickCustName(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700 text-[#111827] dark:text-white"
                    required
                  />
                  <input
                    type="tel"
                    placeholder="Mobile / WhatsApp *"
                    value={quickCustMobile}
                    onChange={(e) => setQuickCustMobile(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700 text-[#111827] dark:text-white"
                    required
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Address (optional)"
                    value={quickCustAddress}
                    onChange={(e) => setQuickCustAddress(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700 text-[#111827] dark:text-white"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-[#F5CC18] text-[#111827] text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    Save &amp; Select
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Cart Items */}
          <div className="border-t border-b border-gray-100 dark:border-gray-800 py-3 max-h-64 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800">
            {cart.length === 0 ? (
              <div className="py-8 text-center text-xs text-gray-400">
                Tap any garment on the left to pick Size &amp; Colour and start billing.
              </div>
            ) : (
              cart.map((line) => {
                const computed = calculations.computedItems.find((i) => i.id === line.id);
                return (
                  <div key={line.id} className="py-2.5 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#111827] dark:text-white truncate">
                          {line.product.name}
                        </div>
                        <div className="text-[11px] font-mono text-gray-500">
                          Size {line.variant.size} · {line.variant.colour} ·{' '}
                          {formatINR(line.product.sellingPrice)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs font-bold text-[#111827] dark:text-white tabular-nums">
                          {formatINR(computed?.lineTotal ?? 0)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeCartLine(line.id)}
                          aria-label="Remove item"
                          className="text-gray-400 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      {/* Qty Stepper */}
                      <div className="inline-flex items-center border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                        <button
                          type="button"
                          onClick={() => updateCartQty(line.id, -1)}
                          className="px-2 py-1 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2.5 font-mono text-xs font-semibold tabular-nums">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(line.id, 1)}
                          className="px-2 py-1 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Item Discount */}
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-gray-400">Disc:</span>
                        <input
                          type="number"
                          min={0}
                          value={line.discountValue || ''}
                          onChange={(e) =>
                            updateCartDiscount(
                              line.id,
                              line.discountType,
                              parseFloat(e.target.value) || 0
                            )
                          }
                          placeholder="0"
                          className="w-16 px-2 py-1 text-xs font-mono rounded-md bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700 text-right"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateCartDiscount(
                              line.id,
                              line.discountType === 'flat' ? 'percent' : 'flat',
                              line.discountValue
                            )
                          }
                          className="px-1.5 py-1 text-[11px] font-mono font-semibold rounded-md bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 cursor-pointer"
                        >
                          {line.discountType === 'flat' ? '₹' : '%'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Bill Discount & Totals */}
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-600 dark:text-gray-400">Bill-Level Discount</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  value={billDiscountValue || ''}
                  onChange={(e) => setBillDiscountValue(Math.max(0, parseFloat(e.target.value) || 0))}
                  placeholder="0"
                  className="w-20 px-2 py-1 text-xs font-mono rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700 text-right"
                />
                <button
                  type="button"
                  onClick={() =>
                    setBillDiscountType((t) => (t === 'flat' ? 'percent' : 'flat'))
                  }
                  className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 cursor-pointer"
                  title="Toggle flat ₹ or percentage %"
                >
                  {billDiscountType === 'flat' ? (
                    <IndianRupee className="w-3.5 h-3.5" />
                  ) : (
                    <Percent className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="pt-2 space-y-1 font-mono text-gray-600 dark:text-gray-400">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatINR(calculations.subtotal)}</span>
              </div>
              {calculations.itemDiscountTotal + calculations.billDiscountAmount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Total Savings</span>
                  <span className="tabular-nums">
                    -{formatINR(calculations.itemDiscountTotal + calculations.billDiscountAmount)}
                  </span>
                </div>
              )}
              {isGstBill && (
                <div className="flex justify-between text-[11px] text-gray-500">
                  <span>Incl. GST (CGST + SGST)</span>
                  <span className="tabular-nums">
                    {formatINR(calculations.cgstTotal, true)} +{' '}
                    {formatINR(calculations.sgstTotal, true)}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center pt-2 border-t border-gray-200 dark:border-gray-800 text-base font-bold text-[#111827] dark:text-white">
                <span className="font-display">Payable Total</span>
                <span className="tabular-nums text-lg">{formatINR(calculations.grandTotal)}</span>
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="space-y-3 pt-2 border-t border-gray-100 dark:border-gray-800">
            <div className="grid grid-cols-4 gap-1.5">
              {(['Cash', 'UPI', 'Card', 'Split'] as PaymentMethod[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setPaymentMethod(mode);
                    if (mode === 'Split') {
                      setSplitCash(String(Math.round(calculations.grandTotal / 2)));
                      setSplitUpi(
                        String(calculations.grandTotal - Math.round(calculations.grandTotal / 2))
                      );
                      setSplitCard('0');
                    }
                  }}
                  className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    paymentMethod === mode
                      ? 'bg-[#111827] dark:bg-[#F5CC18] text-white dark:text-[#111827]'
                      : 'bg-gray-100 dark:bg-[#0B0F19] text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {paymentMethod === 'Split' ? (
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] text-gray-500 block mb-1">Cash (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={splitCash}
                    onChange={(e) => setSplitCash(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-gray-500 block mb-1">UPI (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={splitUpi}
                    onChange={(e) => setSplitUpi(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-gray-500 block mb-1">Card (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={splitCard}
                    onChange={(e) => setSplitCard(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="inline-flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPartialPayment}
                    onChange={(e) => {
                      setIsPartialPayment(e.target.checked);
                      if (e.target.checked) {
                        setPartialPaidAmount(String(Math.round(calculations.grandTotal * 0.5)));
                      }
                    }}
                    className="rounded accent-[#F5CC18]"
                  />
                  <span>Partial Payment (record remaining as customer due)</span>
                </label>
                {isPartialPayment && (
                  <div className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
                    <div className="text-xs">
                      <span className="text-gray-600 dark:text-gray-300 block">Amount Received Now</span>
                      <span className="font-mono text-[11px] font-semibold text-red-600 dark:text-red-400">
                        Due:{' '}
                        {formatINR(
                          Math.max(
                            0,
                            calculations.grandTotal - (parseFloat(partialPaidAmount) || 0)
                          )
                        )}
                      </span>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={calculations.grandTotal}
                      value={partialPaidAmount}
                      onChange={(e) => setPartialPaidAmount(e.target.value)}
                      className="w-28 px-2.5 py-1.5 text-xs font-mono rounded-lg bg-white dark:bg-[#0B0F19] border border-amber-300 dark:border-amber-800 text-right"
                    />
                  </div>
                )}
              </div>
            )}

            <input
              type="text"
              value={billNotes}
              onChange={(e) => setBillNotes(e.target.value)}
              placeholder="Optional counter note (e.g. alteration requested)"
              className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
            />

            <button
              type="button"
              onClick={handleCompleteSale}
              disabled={cart.length === 0}
              className="w-full py-3.5 px-4 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] disabled:opacity-50 disabled:cursor-not-allowed text-[#111827] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Receipt className="w-4 h-4" />
              <span>Complete Sale &amp; Generate Invoice</span>
            </button>
          </div>
        </div>
      </div>

      {/* Size & Colour Variant Picker Modal */}
      {pickerProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#111827] w-full max-w-md rounded-2xl border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-gray-500 font-mono">{pickerProduct.sku}</div>
                <h3 className="font-display font-bold text-base text-[#111827] dark:text-white mt-0.5">
                  {pickerProduct.name}
                </h3>
                <div className="text-xs text-gray-500 mt-0.5">
                  Select Size &amp; Colour · {formatINR(pickerProduct.sellingPrice)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPickerProduct(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-2 max-h-80 overflow-y-auto">
              {pickerProduct.variants.map((variant) => {
                const inCart = getQtyInCart(pickerProduct.id, variant.id);
                const remaining = Math.max(0, variant.stock - inCart);
                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={remaining === 0}
                    onClick={() => addVariantToCart(pickerProduct, variant)}
                    className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                      remaining === 0
                        ? 'opacity-45 border-gray-200 dark:border-gray-800 cursor-not-allowed'
                        : 'border-gray-200 dark:border-gray-700 hover:border-[#F5CC18] hover:bg-[#F5CC18]/10 cursor-pointer'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#111827] dark:text-white">
                        Size {variant.size} · {variant.colour}
                      </div>
                      <div className="text-xs text-gray-500 font-mono">
                        {remaining} available {inCart > 0 ? `(${inCart} in cart)` : ''}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#111827] dark:text-[#F5CC18]">
                      <Check className="w-4 h-4" /> Add
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
