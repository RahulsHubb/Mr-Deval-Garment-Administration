import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Search,
  Plus,
  Minus,
  Trash2,
  Receipt,
  Zap,
  PackagePlus,
  UserPlus,
  ArrowLeft,
  Percent,
  IndianRupee,
  ShoppingBag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  CATEGORIES,
  CategoryType,
  InvoiceItem,
  PaymentMethod,
  Product,
  ProductVariant,
  STANDARD_SIZES,
  SUBCATEGORIES,
} from '../types/store';
import { formatINR, generateId } from '../utils/format';

export const PRESET_COLOURS = [
  'Multicolor',
  'Black',
  'White',
  'Navy Blue',
  'Sky Blue',
  'Maroon',
  'Mustard Yellow',
  'Pink',
  'Emerald Green',
  'Beige',
  'Grey',
  'Red',
  'Custom',
] as const;

interface CartLine {
  id: string;
  product: Product;
  variant: ProductVariant;
  quantity: number;
  discountType: 'flat' | 'percent';
  discountValue: number;
}

interface QuickBillingModalProps {
  open: boolean;
  onClose: () => void;
}

export const QuickBillingModal: React.FC<QuickBillingModalProps> = ({ open, onClose }) => {
  const { db, createInvoice, saveProduct, saveCustomer, openInvoicePreview, notify } = useStore();

  // Responsive mobile tab ('catalog' | 'cart')
  const [mobilePane, setMobilePane] = useState<'catalog' | 'cart'>('catalog');

  // Product Search & Variant Selection
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | CategoryType>('All');
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);

  // Instant Add Product State (pre-selected Colour = 'Multicolor')
  const [showInstantAdd, setShowInstantAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<CategoryType>("Men's Wear");
  const [newSubcategory, setNewSubcategory] = useState<string>(SUBCATEGORIES["Men's Wear"][0]);
  const [newBrand, setNewBrand] = useState('Deval Signature');
  const [newPrice, setNewPrice] = useState('');
  const [newMrp, setNewMrp] = useState('');
  const [newCost, setNewCost] = useState('');
  const [newGst, setNewGst] = useState('5');
  const [newSize, setNewSize] = useState<string>('M');
  const [newCustomSize, setNewCustomSize] = useState('');
  const [newColourOption, setNewColourOption] = useState<string>('Multicolor');
  const [newCustomColour, setNewCustomColour] = useState('');
  const [newStock, setNewStock] = useState('10');

  // Bill Cart & Checkout State
  const [cart, setCart] = useState<CartLine[]>([]);
  const [isGstBill, setIsGstBill] = useState<boolean>(db.settings.gstEnabled);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [showQuickCustomer, setShowQuickCustomer] = useState(false);
  const [quickCustName, setQuickCustName] = useState('');
  const [quickCustMobile, setQuickCustMobile] = useState('');
  const [billDiscountType, setBillDiscountType] = useState<'flat' | 'percent'>('flat');
  const [billDiscountValue, setBillDiscountValue] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [splitCash, setSplitCash] = useState('0');
  const [splitUpi, setSplitUpi] = useState('0');
  const [splitCard, setSplitCard] = useState('0');
  const [isPartialPayment, setIsPartialPayment] = useState(false);
  const [partialPaidAmount, setPartialPaidAmount] = useState('');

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
          id: generateId('qline'),
          product,
          variant,
          quantity: 1,
          discountType: 'flat',
          discountValue: 0,
        },
      ];
    });
    setExpandedProductId(null);
  };

  const openInstantAddForm = (prefillName = '') => {
    setNewName(prefillName || searchQuery.trim());
    const cat = selectedCategory !== 'All' ? selectedCategory : "Men's Wear";
    setNewCategory(cat);
    setNewSubcategory(SUBCATEGORIES[cat][0]);
    setNewBrand('Deval Signature');
    setNewPrice('');
    setNewMrp('');
    setNewCost('');
    setNewGst('5');
    setNewSize('M');
    setNewCustomSize('');
    setNewColourOption('Multicolor'); // Pre-selected Multicolor
    setNewCustomColour('');
    setNewStock('10');
    setShowInstantAdd(true);
  };

  const handleInstantAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const sellPrice = parseFloat(newPrice);
    if (!newName.trim() || Number.isNaN(sellPrice) || sellPrice <= 0) {
      notify('Enter garment name and valid selling price', 'error');
      return;
    }
    const resolvedSize = newSize === 'Custom' ? newCustomSize.trim() : newSize;
    if (!resolvedSize) {
      notify('Enter a valid size', 'error');
      return;
    }
    const resolvedColour =
      newColourOption === 'Custom'
        ? newCustomColour.trim() || 'Multicolor'
        : newColourOption;

    const parsedMrp = parseFloat(newMrp);
    const mrp = !Number.isNaN(parsedMrp) && parsedMrp >= sellPrice ? parsedMrp : sellPrice;
    const parsedCost = parseFloat(newCost);
    const cost =
      !Number.isNaN(parsedCost) && parsedCost >= 0 ? parsedCost : Math.round(sellPrice * 0.6);
    const stockQty = Math.max(1, parseInt(newStock, 10) || 1);

    const variant: ProductVariant = {
      id: generateId('var'),
      size: resolvedSize,
      colour: resolvedColour,
      stock: stockQty,
    };

    const createdProduct = saveProduct({
      name: newName.trim(),
      sku: `MDG-${Math.floor(1000 + Math.random() * 9000)}`,
      barcode: `890123400${Math.floor(1000 + Math.random() * 9000)}`,
      category: newCategory,
      subcategory: newSubcategory,
      brand: newBrand.trim() || 'Deval Signature',
      fabric: 'Cotton Blend',
      supplierId: db.suppliers[0]?.id || '',
      purchaseCost: cost,
      mrp,
      sellingPrice: sellPrice,
      gstRate: parseFloat(newGst) || 0,
      lowStockThreshold: db.settings.defaultLowStockThreshold,
      variants: [variant],
    });

    // Immediately add 1 unit of the newly created product to the quick bill cart
    setCart((prev) => [
      ...prev,
      {
        id: generateId('qline'),
        product: createdProduct,
        variant,
        quantity: 1,
        discountType: 'flat',
        discountValue: 0,
      },
    ]);

    setShowInstantAdd(false);
    setSearchQuery('');
    notify(`"${createdProduct.name}" (${variant.size}/${variant.colour}) added to inventory & bill`);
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
      address: '',
      pinCode: '',
      dob: '',
      anniversary: '',
      whatsappOptIn: true,
      notes: 'Added via Dashboard Quick Billing',
    });
    setSelectedCustomerId(created.id);
    setQuickCustName('');
    setQuickCustMobile('');
    setShowQuickCustomer(false);
  };

  const handleCompleteSale = () => {
    if (cart.length === 0) {
      notify('Add at least one garment to generate a bill', 'error');
      return;
    }

    const { grandTotal } = calculations;
    let amountPaid = grandTotal;
    const breakdown = { cash: 0, upi: 0, card: 0 };

    if (paymentMethod === 'Split') {
      const c = Math.max(0, parseFloat(splitCash) || 0);
      const u = Math.max(0, parseFloat(splitUpi) || 0);
      const d = Math.max(0, parseFloat(splitCard) || 0);
      const sum = c + u + d;
      if (sum <= 0 && !isPartialPayment) {
        notify('Enter Cash, UPI, or Card split amounts', 'error');
        return;
      }
      if (sum > grandTotal) {
        notify(`Split total exceeds Grand Total (${formatINR(grandTotal)})`, 'error');
        return;
      }
      breakdown.cash = c;
      breakdown.upi = u;
      breakdown.card = d;
      amountPaid = sum;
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
      notes: '',
    });

    // Reset modal state, close Quick Billing popup, and open PDF Invoice modal
    setCart([]);
    setBillDiscountValue(0);
    setSelectedCustomerId('');
    setIsPartialPayment(false);
    setPartialPaidAmount('');
    setShowInstantAdd(false);
    setSearchQuery('');
    setMobilePane('catalog');
    onClose();
    openInvoicePreview(created.id);
  };

  if (!open) return null;

  const totalCartUnits = cart.reduce((s, c) => s + c.quantity, 0);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 lg:p-6 bg-black/65 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 14 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white dark:bg-[#111827] w-full max-w-6xl h-[94vh] lg:h-[88vh] rounded-2xl border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden flex flex-col"
        >
          {/* Popup Header */}
          <div className="px-4 sm:px-6 py-3.5 bg-[#111827] text-white flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#F5CC18] text-[#111827] flex items-center justify-center shrink-0">
                <Zap className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display font-bold text-sm sm:text-base truncate">
                  Quick Counter Billing
                </h2>
                <p className="text-[11px] text-gray-400 truncate hidden sm:block">
                  Search garments or add missing products instantly right inside this popup
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex items-center p-0.5 rounded-lg bg-white/10">
                <button
                  type="button"
                  onClick={() => setIsGstBill(true)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                    isGstBill ? 'bg-[#F5CC18] text-[#111827]' : 'text-gray-300'
                  }`}
                >
                  GST
                </button>
                <button
                  type="button"
                  onClick={() => setIsGstBill(false)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                    !isGstBill ? 'bg-[#F5CC18] text-[#111827]' : 'text-gray-300'
                  }`}
                >
                  Non-GST
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close Quick Billing"
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Mobile Pane Switcher (visible below lg) */}
          <div className="lg:hidden px-4 py-2.5 bg-gray-50 dark:bg-[#0B0F19] border-b border-gray-200 dark:border-gray-800 flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobilePane('catalog')}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                mobilePane === 'catalog'
                  ? 'bg-[#111827] dark:bg-[#F5CC18] text-white dark:text-[#111827]'
                  : 'bg-white dark:bg-[#111827] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-800'
              }`}
            >
              1. Products &amp; Instant Add
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('cart')}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                mobilePane === 'cart'
                  ? 'bg-[#111827] dark:bg-[#F5CC18] text-white dark:text-[#111827]'
                  : 'bg-white dark:bg-[#111827] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-800'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>
                2. Bill ({totalCartUnits}) · {formatINR(calculations.grandTotal)}
              </span>
            </button>
          </div>

          {/* Main Responsive Split Body */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
            {/* LEFT PANE: Product Search OR Instant Add Product (7 cols) */}
            <div
              className={`lg:col-span-7 flex flex-col min-h-0 border-r border-gray-200 dark:border-gray-800 ${
                mobilePane === 'catalog' ? 'flex' : 'hidden lg:flex'
              }`}
            >
              {showInstantAdd ? (
                /* Instant Add Missing Product Form inside the same popup */
                <form
                  onSubmit={handleInstantAddProduct}
                  className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-gray-100 dark:border-gray-800">
                    <div>
                      <h3 className="font-display font-bold text-sm sm:text-base flex items-center gap-2">
                        <PackagePlus className="w-4 h-4 text-[#F5CC18]" />
                        Instant Add Product to Inventory &amp; Bill
                      </h3>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Adds the garment to permanent inventory and drops 1 unit into your current bill
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowInstantAdd(false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-xs font-semibold hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Back
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold mb-1">Garment Name *</label>
                      <input
                        type="text"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="e.g. Banarasi Printed Anarkali Kurti"
                        className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-[#F5CC18]"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">Category *</label>
                      <select
                        value={newCategory}
                        onChange={(e) => {
                          const cat = e.target.value as CategoryType;
                          setNewCategory(cat);
                          setNewSubcategory(SUBCATEGORIES[cat][0]);
                        }}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">Subcategory *</label>
                      <select
                        value={newSubcategory}
                        onChange={(e) => setNewSubcategory(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                      >
                        {SUBCATEGORIES[newCategory].map((sc) => (
                          <option key={sc} value={sc}>
                            {sc}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">Selling Price (₹) *</label>
                      <input
                        type="number"
                        min={1}
                        step="any"
                        value={newPrice}
                        onChange={(e) => setNewPrice(e.target.value)}
                        placeholder="e.g. 999"
                        className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-[#F5CC18]"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">MRP (₹) (optional)</label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={newMrp}
                        onChange={(e) => setNewMrp(e.target.value)}
                        placeholder={newPrice || 'Same as selling price'}
                        className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Purchase Cost (₹) (optional)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={newCost}
                        onChange={(e) => setNewCost(e.target.value)}
                        placeholder="Auto 60% if blank"
                        className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">GST Rate (%)</label>
                      <select
                        value={newGst}
                        onChange={(e) => setNewGst(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                      >
                        <option value="0">0%</option>
                        <option value="5">5%</option>
                        <option value="12">12%</option>
                        <option value="18">18%</option>
                      </select>
                    </div>

                    {/* Variant Row: Size + Pre-selected Multicolor + Stock */}
                    <div>
                      <label className="block text-xs font-semibold mb-1">Size *</label>
                      <div className="flex gap-2">
                        <select
                          value={newSize}
                          onChange={(e) => setNewSize(e.target.value)}
                          className="flex-1 px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                        >
                          {STANDARD_SIZES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                          <option value="Custom">Custom</option>
                        </select>
                        {newSize === 'Custom' && (
                          <input
                            type="text"
                            value={newCustomSize}
                            onChange={(e) => setNewCustomSize(e.target.value)}
                            placeholder="e.g. Free / 34"
                            className="w-24 px-2.5 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                            required
                          />
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Colour * (Default: Multicolor)
                      </label>
                      <div className="flex gap-2">
                        <select
                          value={newColourOption}
                          onChange={(e) => setNewColourOption(e.target.value)}
                          className="flex-1 px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                        >
                          {PRESET_COLOURS.map((col) => (
                            <option key={col} value={col}>
                              {col}
                            </option>
                          ))}
                        </select>
                        {newColourOption === 'Custom' && (
                          <input
                            type="text"
                            value={newCustomColour}
                            onChange={(e) => setNewCustomColour(e.target.value)}
                            placeholder="Enter colour"
                            className="w-28 px-2.5 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                            required
                          />
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">Opening Stock Qty *</label>
                      <input
                        type="number"
                        min={1}
                        value={newStock}
                        onChange={(e) => setNewStock(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">Brand</label>
                      <input
                        type="text"
                        value={newBrand}
                        onChange={(e) => setNewBrand(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                      />
                    </div>
                  </div>

                  <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowInstantAdd(false)}
                      className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] text-[#111827] text-xs font-extrabold cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Save &amp; Add to Bill
                    </button>
                  </div>
                </form>
              ) : (
                /* Searchable Product Catalog Pane */
                <>
                  <div className="p-3.5 sm:p-4 border-b border-gray-100 dark:border-gray-800 space-y-2.5 shrink-0">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search garment name, SKU, or barcode..."
                          className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-[#F5CC18]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => openInstantAddForm()}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111827] dark:bg-[#F5CC18] text-white dark:text-[#111827] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                      >
                        <PackagePlus className="w-3.5 h-3.5" />
                        Add Missing Product
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {(['All', ...CATEGORIES] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedCategory(cat)}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                            selectedCategory === cat
                              ? 'bg-[#F5CC18] text-[#111827]'
                              : 'bg-gray-100 dark:bg-[#0B0F19] text-gray-600 dark:text-gray-300'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-3.5 sm:p-4">
                    {filteredProducts.length === 0 ? (
                      <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 space-y-3">
                        <div className="text-sm font-semibold text-[#111827] dark:text-white">
                          No product found for &ldquo;{searchQuery}&rdquo;
                        </div>
                        <p className="text-xs text-gray-500 max-w-sm mx-auto">
                          Add this garment instantly to inventory with pre-selected Multicolor &amp;
                          continue billing without leaving this screen.
                        </p>
                        <button
                          type="button"
                          onClick={() => openInstantAddForm(searchQuery.trim())}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] text-[#111827] text-xs font-extrabold cursor-pointer"
                        >
                          <PackagePlus className="w-4 h-4" />
                          Add &ldquo;{searchQuery.trim() || 'New Garment'}&rdquo; Instantly
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {filteredProducts.map((product) => {
                          const totalStock = product.variants.reduce((s, v) => s + v.stock, 0);
                          const isExpanded = expandedProductId === product.id;
                          return (
                            <div
                              key={product.id}
                              className={`rounded-xl border p-3.5 transition-all ${
                                isExpanded
                                  ? 'border-[#F5CC18] bg-[#F5CC18]/5'
                                  : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0B0F19]/60 hover:border-[#F5CC18]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  const available = product.variants.filter((v) => v.stock > 0);
                                  if (available.length === 1) {
                                    addVariantToCart(product, available[0]);
                                  } else {
                                    setExpandedProductId(isExpanded ? null : product.id);
                                  }
                                }}
                                className="w-full text-left cursor-pointer"
                              >
                                <div className="flex items-center justify-between text-[11px] text-gray-500">
                                  <span className="truncate">{product.subcategory}</span>
                                  <span className="font-mono">{product.sku}</span>
                                </div>
                                <div className="mt-1 font-display font-bold text-xs sm:text-sm text-[#111827] dark:text-white line-clamp-1">
                                  {product.name}
                                </div>
                                <div className="mt-2 flex items-center justify-between">
                                  <span className="font-mono text-sm font-bold tabular-nums">
                                    {formatINR(product.sellingPrice)}
                                  </span>
                                  <span
                                    className={`font-mono text-[11px] font-semibold ${
                                      totalStock === 0
                                        ? 'text-red-500'
                                        : totalStock <= product.lowStockThreshold
                                        ? 'text-amber-600 dark:text-amber-400'
                                        : 'text-emerald-600 dark:text-emerald-400'
                                    }`}
                                  >
                                    {totalStock} pcs · {product.variants.length} var
                                  </span>
                                </div>
                              </button>

                              {isExpanded && (
                                <div className="mt-3 pt-2.5 border-t border-gray-200 dark:border-gray-800 space-y-1.5">
                                  {product.variants.map((v) => {
                                    const rem = Math.max(0, v.stock - getQtyInCart(product.id, v.id));
                                    return (
                                      <button
                                        key={v.id}
                                        type="button"
                                        disabled={rem === 0}
                                        onClick={() => addVariantToCart(product, v)}
                                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs border border-gray-200 dark:border-gray-700 hover:border-[#F5CC18] hover:bg-[#F5CC18]/15 disabled:opacity-40 cursor-pointer"
                                      >
                                        <span className="font-medium">
                                          {v.size} · {v.colour}
                                        </span>
                                        <span className="font-mono text-[11px]">
                                          {rem} left · + Add
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* RIGHT PANE: Live Bill Cart & Payment (5 cols) */}
            <div
              className={`lg:col-span-5 flex flex-col min-h-0 bg-gray-50/60 dark:bg-[#0B0F19]/40 ${
                mobilePane === 'cart' ? 'flex' : 'hidden lg:flex'
              }`}
            >
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
                {/* Customer Selector */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-gray-700 dark:text-gray-300">Customer</span>
                    <button
                      type="button"
                      onClick={() => setShowQuickCustomer((v) => !v)}
                      className="inline-flex items-center gap-1 font-semibold text-[#111827] dark:text-[#F5CC18] hover:underline cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      {showQuickCustomer ? 'Cancel' : 'Quick Add'}
                    </button>
                  </div>
                  {!showQuickCustomer ? (
                    <select
                      value={selectedCustomerId}
                      onChange={(e) => setSelectedCustomerId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700"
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
                      className="p-2.5 rounded-xl bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700 flex flex-wrap gap-2"
                    >
                      <input
                        type="text"
                        placeholder="Name *"
                        value={quickCustName}
                        onChange={(e) => setQuickCustName(e.target.value)}
                        className="flex-1 min-w-[110px] px-2.5 py-1.5 text-xs rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                        required
                      />
                      <input
                        type="tel"
                        placeholder="Mobile *"
                        value={quickCustMobile}
                        onChange={(e) => setQuickCustMobile(e.target.value)}
                        className="w-28 px-2.5 py-1.5 text-xs font-mono rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                        required
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-[#F5CC18] text-[#111827] text-xs font-bold cursor-pointer"
                      >
                        Save
                      </button>
                    </form>
                  )}
                </div>

                {/* Cart Items List */}
                <div className="bg-white dark:bg-[#111827] rounded-xl border border-gray-200 dark:border-gray-800 divide-y divide-gray-100 dark:divide-gray-800">
                  {cart.length === 0 ? (
                    <div className="p-6 text-center text-xs text-gray-400">
                      Select garments on the left or click &ldquo;Add Missing Product&rdquo; to build
                      this bill.
                    </div>
                  ) : (
                    cart.map((line) => {
                      const comp = calculations.computedItems.find((i) => i.id === line.id);
                      return (
                        <div key={line.id} className="p-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-bold truncate">{line.product.name}</div>
                              <div className="text-[11px] font-mono text-gray-400">
                                {line.variant.size} · {line.variant.colour} ·{' '}
                                {formatINR(line.product.sellingPrice)}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono text-xs font-bold tabular-nums">
                                {formatINR(comp?.lineTotal ?? 0)}
                              </span>
                              <button
                                type="button"
                                onClick={() => setCart((p) => p.filter((x) => x.id !== line.id))}
                                className="text-gray-400 hover:text-red-500 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="inline-flex items-center border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                              <button
                                type="button"
                                onClick={() => updateCartQty(line.id, -1)}
                                className="px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-2.5 font-mono text-xs font-semibold tabular-nums">
                                {line.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(line.id, 1)}
                                className="px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            <span className="text-[11px] text-gray-400 font-mono">
                              Stock: {line.variant.stock}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Bill Discount & Totals */}
                <div className="bg-white dark:bg-[#111827] rounded-xl border border-gray-200 dark:border-gray-800 p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-gray-500">Bill Discount</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        value={billDiscountValue || ''}
                        onChange={(e) =>
                          setBillDiscountValue(Math.max(0, parseFloat(e.target.value) || 0))
                        }
                        placeholder="0"
                        className="w-20 px-2 py-1 text-xs font-mono text-right rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setBillDiscountType((t) => (t === 'flat' ? 'percent' : 'flat'))
                        }
                        className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 cursor-pointer"
                      >
                        {billDiscountType === 'flat' ? (
                          <IndianRupee className="w-3 h-3" />
                        ) : (
                          <Percent className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="font-mono space-y-1 text-gray-500 pt-1">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="tabular-nums">{formatINR(calculations.subtotal)}</span>
                    </div>
                    {isGstBill && (
                      <div className="flex justify-between text-[11px]">
                        <span>Incl. CGST + SGST</span>
                        <span className="tabular-nums">
                          {formatINR(calculations.taxTotal, true)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center pt-2 border-t border-gray-100 dark:border-gray-800 text-base font-bold text-[#111827] dark:text-white">
                      <span className="font-display">Payable</span>
                      <span className="tabular-nums">{formatINR(calculations.grandTotal)}</span>
                    </div>
                  </div>
                </div>

                {/* Payment Mode */}
                <div className="space-y-2.5">
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['Cash', 'UPI', 'Card', 'Split'] as PaymentMethod[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(mode);
                          if (mode === 'Split') {
                            const half = Math.round(calculations.grandTotal / 2);
                            setSplitCash(String(half));
                            setSplitUpi(String(calculations.grandTotal - half));
                            setSplitCard('0');
                          }
                        }}
                        className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                          paymentMethod === mode
                            ? 'bg-[#111827] dark:bg-[#F5CC18] text-white dark:text-[#111827]'
                            : 'bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>

                  {paymentMethod === 'Split' ? (
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="number"
                        min={0}
                        value={splitCash}
                        onChange={(e) => setSplitCash(e.target.value)}
                        placeholder="Cash"
                        className="px-2 py-1.5 text-xs font-mono rounded-lg bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700"
                      />
                      <input
                        type="number"
                        min={0}
                        value={splitUpi}
                        onChange={(e) => setSplitUpi(e.target.value)}
                        placeholder="UPI"
                        className="px-2 py-1.5 text-xs font-mono rounded-lg bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700"
                      />
                      <input
                        type="number"
                        min={0}
                        value={splitCard}
                        onChange={(e) => setSplitCard(e.target.value)}
                        placeholder="Card"
                        className="px-2 py-1.5 text-xs font-mono rounded-lg bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700"
                      />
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
                        <span>Partial Payment (record pending due)</span>
                      </label>
                      {isPartialPayment && (
                        <input
                          type="number"
                          min={0}
                          max={calculations.grandTotal}
                          value={partialPaidAmount}
                          onChange={(e) => setPartialPaidAmount(e.target.value)}
                          placeholder="Amount received now"
                          className="w-full px-3 py-1.5 text-xs font-mono rounded-lg bg-white dark:bg-[#111827] border border-amber-300 dark:border-amber-800"
                        />
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Sticky Checkout Button */}
              <div className="p-4 border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-[#111827] shrink-0">
                <button
                  type="button"
                  onClick={handleCompleteSale}
                  disabled={cart.length === 0}
                  className="w-full py-3 px-4 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] disabled:opacity-50 disabled:cursor-not-allowed text-[#111827] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Receipt className="w-4 h-4" />
                  <span>Generate Bill · {formatINR(calculations.grandTotal)}</span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
