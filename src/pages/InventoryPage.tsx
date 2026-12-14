import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Edit3,
  Trash2,
  SlidersHorizontal,
  AlertTriangle,
  Download,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  CATEGORIES,
  CategoryType,
  Product,
  ProductVariant,
  STANDARD_SIZES,
  StockAdjustment,
  SUBCATEGORIES,
} from '../types/store';
import {
  exportToCSV,
  formatDateTime,
  formatINR,
  formatNumberIN,
  generateId,
} from '../utils/format';

type InventoryTab = 'catalog' | 'low-stock' | 'adjustments';

export const InventoryPage: React.FC = () => {
  const { db, saveProduct, deleteProduct, adjustStock, notify } = useStore();

  const [tab, setTab] = useState<InventoryTab>('catalog');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | CategoryType>('All');

  // Product Modal State
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formName, setFormName] = useState('');
  const [formSku, setFormSku] = useState('');
  const [formBarcode, setFormBarcode] = useState('');
  const [formCategory, setFormCategory] = useState<CategoryType>("Men's Wear");
  const [formSubcategory, setFormSubcategory] = useState('Shirts');
  const [formBrand, setFormBrand] = useState('');
  const [formFabric, setFormFabric] = useState('');
  const [formSupplierId, setFormSupplierId] = useState('');
  const [formCost, setFormCost] = useState('');
  const [formMrp, setFormMrp] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formGst, setFormGst] = useState('5');
  const [formThreshold, setFormThreshold] = useState(
    String(db.settings.defaultLowStockThreshold)
  );
  const [formVariants, setFormVariants] = useState<ProductVariant[]>([]);
  const [newVarSize, setNewVarSize] = useState<string>('M');
  const [customSizeText, setCustomSizeText] = useState('');
  const [newVarColour, setNewVarColour] = useState('Multicolor');
  const [newVarStock, setNewVarStock] = useState('5');

  // Stock Adjustment Modal State
  const [adjustTarget, setAdjustTarget] = useState<{
    product: Product;
    variant: ProductVariant;
  } | null>(null);
  const [adjType, setAdjType] = useState<StockAdjustment['type']>('Damaged');
  const [adjQty, setAdjQty] = useState('1');
  const [adjNote, setAdjNote] = useState('');

  // Confirm delete state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const valuation = useMemo(() => {
    let totalUnits = 0;
    let costValue = 0;
    let retailValue = 0;
    let lowStockVariants = 0;
    for (const p of db.products) {
      for (const v of p.variants) {
        totalUnits += v.stock;
        costValue += v.stock * p.purchaseCost;
        retailValue += v.stock * p.sellingPrice;
        if (v.stock <= p.lowStockThreshold) lowStockVariants += 1;
      }
    }
    return { totalUnits, costValue, retailValue, lowStockVariants };
  }, [db.products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (tab === 'low-stock') {
        const hasLow = p.variants.some((v) => v.stock <= p.lowStockThreshold);
        if (!hasLow) return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.subcategory.toLowerCase().includes(q) ||
        p.fabric.toLowerCase().includes(q)
      );
    });
  }, [db.products, search, categoryFilter, tab]);

  const openAddModal = () => {
    setEditingProduct(null);
    setFormName('');
    setFormSku(`MDG-${Math.floor(1000 + Math.random() * 9000)}`);
    setFormBarcode(`890123400${Math.floor(1000 + Math.random() * 9000)}`);
    setFormCategory("Men's Wear");
    setFormSubcategory(SUBCATEGORIES["Men's Wear"][0]);
    setFormBrand('Deval Signature');
    setFormFabric('');
    setFormSupplierId(db.suppliers[0]?.id || '');
    setFormCost('');
    setFormMrp('');
    setFormPrice('');
    setFormGst('5');
    setFormThreshold(String(db.settings.defaultLowStockThreshold));
    setFormVariants([{ id: generateId('var'), size: 'M', colour: 'Multicolor', stock: 10 }]);
    setNewVarSize('L');
    setCustomSizeText('');
    setNewVarColour('Multicolor');
    setNewVarStock('5');
    setShowProductModal(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setFormName(product.name);
    setFormSku(product.sku);
    setFormBarcode(product.barcode);
    setFormCategory(product.category);
    setFormSubcategory(product.subcategory);
    setFormBrand(product.brand);
    setFormFabric(product.fabric);
    setFormSupplierId(product.supplierId);
    setFormCost(String(product.purchaseCost));
    setFormMrp(String(product.mrp));
    setFormPrice(String(product.sellingPrice));
    setFormGst(String(product.gstRate));
    setFormThreshold(String(product.lowStockThreshold));
    setFormVariants(product.variants.map((v) => ({ ...v })));
    setNewVarSize('M');
    setCustomSizeText('');
    setNewVarColour('Multicolor');
    setNewVarStock('5');
    setShowProductModal(true);
  };

  const handleAddVariantRow = () => {
    const resolvedSize = newVarSize === 'Custom' ? customSizeText.trim() : newVarSize;
    if (!resolvedSize || !newVarColour.trim()) {
      notify('Enter both Size and Colour for the variant', 'error');
      return;
    }
    const exists = formVariants.some(
      (v) =>
        v.size.toLowerCase() === resolvedSize.toLowerCase() &&
        v.colour.toLowerCase() === newVarColour.trim().toLowerCase()
    );
    if (exists) {
      notify('This Size & Colour combination already exists', 'error');
      return;
    }
    setFormVariants((prev) => [
      ...prev,
      {
        id: generateId('var'),
        size: resolvedSize,
        colour: newVarColour.trim(),
        stock: Math.max(0, parseInt(newVarStock, 10) || 0),
      },
    ]);
    setNewVarColour('Multicolor');
    setCustomSizeText('');
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const cost = parseFloat(formCost);
    const mrp = parseFloat(formMrp);
    const price = parseFloat(formPrice);
    if (!formName.trim() || !formSku.trim()) {
      notify('Product name and SKU are required', 'error');
      return;
    }
    if (Number.isNaN(cost) || Number.isNaN(mrp) || Number.isNaN(price) || price <= 0) {
      notify('Enter valid Purchase Cost, MRP, and Selling Price', 'error');
      return;
    }
    if (formVariants.length === 0) {
      notify('Add at least one Size & Colour variant', 'error');
      return;
    }

    saveProduct({
      id: editingProduct?.id,
      createdAt: editingProduct?.createdAt,
      name: formName.trim(),
      sku: formSku.trim().toUpperCase(),
      barcode: formBarcode.trim(),
      category: formCategory,
      subcategory: formSubcategory,
      brand: formBrand.trim() || 'Deval Signature',
      fabric: formFabric.trim() || 'Cotton Blend',
      supplierId: formSupplierId,
      purchaseCost: cost,
      mrp,
      sellingPrice: price,
      gstRate: parseFloat(formGst) || 0,
      lowStockThreshold: Math.max(0, parseInt(formThreshold, 10) || 5),
      variants: formVariants,
    });
    setShowProductModal(false);
  };

  const handleSaveAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const raw = parseInt(adjQty, 10);
    if (Number.isNaN(raw) || raw === 0) {
      notify('Enter a valid non-zero quantity', 'error');
      return;
    }
    const delta = adjType === 'Damaged' ? -Math.abs(raw) : raw;
    adjustStock({
      productId: adjustTarget.product.id,
      variantId: adjustTarget.variant.id,
      type: adjType,
      quantityChange: delta,
      note: adjNote.trim() || `${adjType} adjustment`,
    });
    setAdjustTarget(null);
    setAdjQty('1');
    setAdjNote('');
  };

  const handleExportValuation = () => {
    const rows: (string | number)[][] = [];
    for (const p of db.products) {
      for (const v of p.variants) {
        rows.push([
          p.sku,
          p.barcode,
          p.name,
          p.category,
          p.subcategory,
          p.brand,
          p.fabric,
          v.size,
          v.colour,
          v.stock,
          p.purchaseCost,
          p.mrp,
          p.sellingPrice,
          p.gstRate,
          v.stock * p.purchaseCost,
          v.stock * p.sellingPrice,
        ]);
      }
    }
    exportToCSV(
      `mr-deval-inventory-valuation-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'SKU',
        'Barcode',
        'Product',
        'Category',
        'Subcategory',
        'Brand',
        'Fabric',
        'Size',
        'Colour',
        'Stock Qty',
        'Purchase Cost',
        'MRP',
        'Selling Price',
        'GST %',
        'Cost Valuation',
        'Retail Valuation',
      ],
      rows
    );
  };

  return (
    <div className="space-y-6">
      {/* Valuation Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500">Available Stock</div>
          <div className="mt-1 font-mono text-xl font-bold text-[#111827] dark:text-white tabular-nums">
            {formatNumberIN(valuation.totalUnits)} pcs
          </div>
          <div className="text-[11px] text-gray-400 mt-0.5">{db.products.length} garment styles</div>
        </div>
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500">Stock Valuation (Cost)</div>
          <div className="mt-1 font-mono text-xl font-bold text-[#111827] dark:text-white tabular-nums">
            {formatINR(valuation.costValue)}
          </div>
          <div className="text-[11px] text-gray-400 mt-0.5">Purchase cost basis</div>
        </div>
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500">Retail Stock Value</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatINR(valuation.retailValue)}
          </div>
          <div className="text-[11px] text-gray-400 mt-0.5">
            Est. margin: {formatINR(valuation.retailValue - valuation.costValue)}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>Low-Stock Variants</span>
            {valuation.lowStockVariants > 0 && (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            )}
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            {valuation.lowStockVariants} alerts
          </div>
          <div className="text-[11px] text-gray-400 mt-0.5">At or below threshold</div>
        </div>
      </div>

      {/* Tabs & Action Bar */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-gray-100 dark:bg-[#0B0F19] self-start">
          {(
            [
              { id: 'catalog', label: 'All Products' },
              { id: 'low-stock', label: `Low Stock (${valuation.lowStockVariants})` },
              { id: 'adjustments', label: 'Adjustment & Damage Log' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === t.id
                  ? 'bg-[#F5CC18] text-[#111827]'
                  : 'text-gray-600 dark:text-gray-400 hover:text-[#111827] dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab !== 'adjustments' && (
            <>
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search SKU, barcode, garment..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'All' | CategoryType)}
                className="px-3 py-2 text-xs font-medium rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
              >
                <option value="All">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </>
          )}

          <button
            type="button"
            onClick={handleExportValuation}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Valuation CSV
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] text-[#111827] text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Garment
          </button>
        </div>
      </div>

      {/* Catalog / Low-Stock View */}
      {tab !== 'adjustments' ? (
        <div className="space-y-4">
          {filteredProducts.length === 0 ? (
            <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-12 text-center text-sm text-gray-400">
              No garments found matching this view.
            </div>
          ) : (
            filteredProducts.map((product) => {
              const totalStock = product.variants.reduce((s, v) => s + v.stock, 0);
              const supplier = db.suppliers.find((s) => s.id === product.supplierId);
              return (
                <div
                  key={product.id}
                  className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-5"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
                    <div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {product.category} · {product.subcategory} · {product.brand} ·{' '}
                        {product.fabric}
                      </div>
                      <h3 className="font-display font-bold text-base text-[#111827] dark:text-white mt-1">
                        {product.name}
                      </h3>
                      <div className="mt-1 text-xs font-mono text-gray-400">
                        SKU: {product.sku} · Barcode: {product.barcode || '—'} · Supplier:{' '}
                        {supplier?.name || 'Direct'}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-5 shrink-0">
                      <div className="text-left lg:text-right font-mono text-xs space-y-0.5">
                        <div className="text-gray-500">
                          Cost: {formatINR(product.purchaseCost)} · MRP: {formatINR(product.mrp)}
                        </div>
                        <div className="text-sm font-bold text-[#111827] dark:text-white">
                          Sell: {formatINR(product.sellingPrice)} · GST {product.gstRate}%
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                        {confirmDeleteId === product.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                deleteProduct(product.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-xs cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(product.id)}
                            aria-label="Delete product"
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Size & Colour Variant Stock Matrix */}
                  <div className="pt-4">
                    <div className="flex items-center justify-between text-xs text-gray-500 mb-2.5">
                      <span>
                        Size &amp; Colour Matrix · Alert threshold ≤ {product.lowStockThreshold} pcs
                      </span>
                      <span className="font-mono font-semibold text-[#111827] dark:text-white">
                        Total: {totalStock} pcs ({formatINR(totalStock * product.purchaseCost)} cost)
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {product.variants.map((variant) => {
                        const isLow = variant.stock <= product.lowStockThreshold;
                        return (
                          <div
                            key={variant.id}
                            className={`flex items-center justify-between p-3 rounded-xl border ${
                              isLow
                                ? 'border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20'
                                : 'border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-[#0B0F19]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#111827] dark:text-white truncate">
                                Size {variant.size} · {variant.colour}
                              </div>
                              <div
                                className={`text-xs font-mono font-semibold mt-0.5 tabular-nums ${
                                  variant.stock === 0
                                    ? 'text-red-600 dark:text-red-400'
                                    : isLow
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                {variant.stock} pcs {isLow ? '(Low)' : ''}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setAdjustTarget({ product, variant });
                                setAdjType('Damaged');
                                setAdjQty('1');
                                setAdjNote('');
                              }}
                              title="Adjust stock or log damaged unit"
                              className="p-1.5 rounded-lg text-gray-500 hover:text-[#111827] dark:hover:text-[#F5CC18] hover:bg-white dark:hover:bg-gray-800 transition-colors cursor-pointer shrink-0"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* Stock Adjustments & Damaged Log */
        <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800 text-left text-xs text-gray-500">
                  <th className="py-3.5 px-5 font-medium">Date</th>
                  <th className="py-3.5 px-4 font-medium">Garment &amp; Variant</th>
                  <th className="py-3.5 px-4 font-medium">Type</th>
                  <th className="py-3.5 px-4 font-medium text-right">Qty Change</th>
                  <th className="py-3.5 px-5 font-medium">Reason / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {db.stockAdjustments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-sm text-gray-400">
                      No stock adjustments logged yet.
                    </td>
                  </tr>
                ) : (
                  db.stockAdjustments.map((adj) => (
                    <tr key={adj.id}>
                      <td className="py-3 px-5 font-mono text-xs text-gray-500 whitespace-nowrap">
                        {formatDateTime(adj.date)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-xs text-[#111827] dark:text-white">
                          {adj.productName}
                        </div>
                        <div className="text-[11px] font-mono text-gray-400">
                          Size {adj.size} · {adj.colour}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                        <span
                          className={
                            adj.type === 'Damaged'
                              ? 'text-red-600 dark:text-red-400'
                              : adj.type === 'Restock' || adj.type === 'Return Restock'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }
                        >
                          {adj.type}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-bold tabular-nums">
                        {adj.quantityChange > 0 ? `+${adj.quantityChange}` : adj.quantityChange}
                      </td>
                      <td className="py-3 px-5 text-xs text-gray-600 dark:text-gray-300">
                        {adj.note}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {showProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#111827] w-full max-w-2xl rounded-2xl border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between shrink-0">
              <h3 className="font-display font-bold text-base text-[#111827] dark:text-white">
                {editingProduct ? 'Edit Garment & Variants' : 'Add New Garment'}
              </h3>
              <button
                type="button"
                onClick={() => setShowProductModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Garment Name *</label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Jaipuri Block Print Straight Kurti"
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">SKU *</label>
                  <input
                    type="text"
                    value={formSku}
                    onChange={(e) => setFormSku(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Barcode</label>
                  <input
                    type="text"
                    value={formBarcode}
                    onChange={(e) => setFormBarcode(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Category *</label>
                  <select
                    value={formCategory}
                    onChange={(e) => {
                      const nextCat = e.target.value as CategoryType;
                      setFormCategory(nextCat);
                      setFormSubcategory(SUBCATEGORIES[nextCat][0]);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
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
                    value={formSubcategory}
                    onChange={(e) => setFormSubcategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  >
                    {SUBCATEGORIES[formCategory].map((sc) => (
                      <option key={sc} value={sc}>
                        {sc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Brand</label>
                  <input
                    type="text"
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    placeholder="e.g. Deval Signature"
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Fabric Details</label>
                  <input
                    type="text"
                    value={formFabric}
                    onChange={(e) => setFormFabric(e.target.value)}
                    placeholder="e.g. 100% Pure Mulmul Cotton"
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Supplier</label>
                  <select
                    value={formSupplierId}
                    onChange={(e) => setFormSupplierId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  >
                    <option value="">Direct / Unassigned</option>
                    {db.suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Low-Stock Alert Threshold</label>
                  <input
                    type="number"
                    min={0}
                    value={formThreshold}
                    onChange={(e) => setFormThreshold(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-gray-100 dark:border-gray-800">
                <div>
                  <label className="block text-xs font-semibold mb-1">Purchase Cost (₹) *</label>
                  <input
                    type="number"
                    min={0}
                    value={formCost}
                    onChange={(e) => setFormCost(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">MRP (₹) *</label>
                  <input
                    type="number"
                    min={0}
                    value={formMrp}
                    onChange={(e) => setFormMrp(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Selling Price (₹) *</label>
                  <input
                    type="number"
                    min={0}
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">GST Rate (%)</label>
                  <select
                    value={formGst}
                    onChange={(e) => setFormGst(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  >
                    <option value="0">0%</option>
                    <option value="5">5%</option>
                    <option value="12">12%</option>
                    <option value="18">18%</option>
                  </select>
                </div>
              </div>

              {/* Size & Colour Matrix Builder */}
              <div className="pt-3 border-t border-gray-100 dark:border-gray-800 space-y-3">
                <div className="text-xs font-bold text-[#111827] dark:text-white">
                  Size &amp; Colour Stock Matrix ({formVariants.length} variants)
                </div>

                <div className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-4 sm:col-span-3">
                    <label className="block text-[11px] text-gray-500 mb-1">Size</label>
                    <select
                      value={newVarSize}
                      onChange={(e) => setNewVarSize(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    >
                      {STANDARD_SIZES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                      <option value="Custom">Custom</option>
                    </select>
                  </div>

                  {newVarSize === 'Custom' && (
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[11px] text-gray-500 mb-1">Custom</label>
                      <input
                        type="text"
                        value={customSizeText}
                        onChange={(e) => setCustomSizeText(e.target.value)}
                        placeholder="e.g. 32"
                        className="w-full px-2.5 py-2 text-xs rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                      />
                    </div>
                  )}

                  <div className={newVarSize === 'Custom' ? 'col-span-4 sm:col-span-3' : 'col-span-5 sm:col-span-5'}>
                    <label className="block text-[11px] text-gray-500 mb-1">
                      Colour (Default: Multicolor)
                    </label>
                    <input
                      type="text"
                      list="mdg-colour-presets"
                      value={newVarColour}
                      onChange={(e) => setNewVarColour(e.target.value)}
                      placeholder="Multicolor"
                      className="w-full px-2.5 py-2 text-xs rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    />
                    <datalist id="mdg-colour-presets">
                      <option value="Multicolor" />
                      <option value="Black" />
                      <option value="White" />
                      <option value="Navy Blue" />
                      <option value="Sky Blue" />
                      <option value="Maroon" />
                      <option value="Mustard Yellow" />
                      <option value="Pink" />
                      <option value="Emerald Green" />
                      <option value="Beige" />
                    </datalist>
                  </div>

                  <div className="col-span-6 sm:col-span-2">
                    <label className="block text-[11px] text-gray-500 mb-1">Qty</label>
                    <input
                      type="number"
                      min={0}
                      value={newVarStock}
                      onChange={(e) => setNewVarStock(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs font-mono rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                    />
                  </div>

                  <div className="col-span-6 sm:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddVariantRow}
                      className="w-full py-2 px-3 rounded-lg bg-[#111827] dark:bg-[#F5CC18] text-white dark:text-[#111827] text-xs font-bold cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {formVariants.map((v, idx) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-800 text-xs"
                    >
                      <span className="font-semibold">
                        Size {v.size} · {v.colour}
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          value={v.stock}
                          onChange={(e) => {
                            const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                            setFormVariants((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, stock: val } : item))
                            );
                          }}
                          className="w-20 px-2 py-1 font-mono text-right rounded bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setFormVariants((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-gray-400 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowProductModal(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] text-[#111827] text-xs font-bold cursor-pointer"
                >
                  {editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjustment / Damaged Stock Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#111827] w-full max-w-md rounded-2xl border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base">Adjust Variant Stock</h3>
                <p className="text-xs text-gray-500">
                  {adjustTarget.product.name} · Size {adjustTarget.variant.size} /{' '}
                  {adjustTarget.variant.colour}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAdjustment} className="p-5 space-y-4">
              <div className="text-xs font-mono text-gray-500">
                Current Available Stock:{' '}
                <strong className="text-[#111827] dark:text-white">
                  {adjustTarget.variant.stock} pcs
                </strong>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Adjustment Type</label>
                <select
                  value={adjType}
                  onChange={(e) => setAdjType(e.target.value as StockAdjustment['type'])}
                  className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                >
                  <option value="Damaged">Log Damaged Stock (Deduct)</option>
                  <option value="Restock">Manual Restock (Add)</option>
                  <option value="Audit Correction">Audit Correction (+ or -)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Quantity {adjType === 'Audit Correction' ? '(use - for reduction)' : '(pieces)'}
                </label>
                <input
                  type="number"
                  value={adjQty}
                  onChange={(e) => setAdjQty(e.target.value)}
                  min={adjType === 'Audit Correction' ? undefined : 1}
                  className="w-full px-3 py-2 text-sm font-mono rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Reason / Note</label>
                <input
                  type="text"
                  value={adjNote}
                  onChange={(e) => setAdjNote(e.target.value)}
                  placeholder="e.g. Fabric defect, shelf audit count"
                  className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#F5CC18] text-[#111827] text-xs font-bold cursor-pointer"
                >
                  Apply Stock Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
