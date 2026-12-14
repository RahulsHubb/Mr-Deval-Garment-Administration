import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  ArrowUpRight,
  AlertTriangle,
  FileText,
  Users,
  ShoppingBag,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDate, formatINR, formatNumberIN } from '../utils/format';
import { QuickBillingModal } from '../components/QuickBillingModal';

type DateRangeKey = '7d' | '30d' | '12m';
type ChartMode = 'bar' | 'area';

export const DashboardPage: React.FC = () => {
  const { db, setActiveTab, openInvoicePreview, theme } = useStore();
  const [chartRange, setChartRange] = useState<DateRangeKey>('30d');
  const [chartMode, setChartMode] = useState<ChartMode>('bar');
  const [quickBillingOpen, setQuickBillingOpen] = useState(false);

  const metrics = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfWeek = startOfToday - 6 * 86400000;
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const startOfYear = new Date(now.getFullYear(), 0, 1).getTime();

    let todaySales = 0;
    let weeklySales = 0;
    let monthlySales = 0;
    let yearlySales = 0;
    let totalRevenue = 0;
    let totalCogs = 0;
    let pendingCustomerBalances = 0;

    for (const inv of db.invoices) {
      const ts = new Date(inv.date).getTime();
      totalRevenue += inv.grandTotal;
      pendingCustomerBalances += inv.balanceDue;
      for (const item of inv.items) {
        totalCogs += item.purchaseCost * item.quantity;
      }
      if (ts >= startOfToday) todaySales += inv.grandTotal;
      if (ts >= startOfWeek) weeklySales += inv.grandTotal;
      if (ts >= startOfMonth) monthlySales += inv.grandTotal;
      if (ts >= startOfYear) yearlySales += inv.grandTotal;
    }

    let availableStock = 0;
    let lowStockAlerts = 0;
    let stockValuationCost = 0;
    let stockValuationRetail = 0;

    for (const prod of db.products) {
      for (const v of prod.variants) {
        availableStock += v.stock;
        stockValuationCost += v.stock * prod.purchaseCost;
        stockValuationRetail += v.stock * prod.sellingPrice;
        if (v.stock <= prod.lowStockThreshold) lowStockAlerts += 1;
      }
    }

    const totalPurchases = db.purchases.reduce((s, p) => s + p.totalAmount, 0);
    const supplierDues = db.purchases.reduce((s, p) => s + p.balanceDue, 0);
    const operatingExpenses = db.expenses.reduce((s, e) => s + e.amount, 0);
    const grossProfit = totalRevenue - totalCogs;
    const netProfit = grossProfit - operatingExpenses;

    return {
      todaySales,
      weeklySales,
      monthlySales,
      yearlySales,
      totalCustomers: db.customers.length,
      availableStock,
      lowStockAlerts,
      stockValuationCost,
      stockValuationRetail,
      totalPurchases,
      operatingExpenses,
      grossProfit,
      netProfit,
      pendingCustomerBalances,
      supplierDues,
    };
  }, [db]);

  // Chart Data Builder
  const chartData = useMemo(() => {
    const now = new Date();
    if (chartRange === '7d' || chartRange === '30d') {
      const days = chartRange === '7d' ? 7 : 30;
      const buckets: { key: string; label: string; sales: number; expenses: number }[] = [];
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`;
        const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        buckets.push({ key, label, sales: 0, expenses: 0 });
      }
      const map = new Map(buckets.map((b) => [b.key, b]));
      for (const inv of db.invoices) {
        const d = new Date(inv.date);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`;
        const bucket = map.get(key);
        if (bucket) bucket.sales += inv.grandTotal;
      }
      for (const exp of db.expenses) {
        const d = new Date(exp.date);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`;
        const bucket = map.get(key);
        if (bucket) bucket.expenses += exp.amount;
      }
      return buckets;
    } else {
      const buckets: { key: string; label: string; sales: number; expenses: number }[] = [];
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
        buckets.push({ key, label, sales: 0, expenses: 0 });
      }
      const map = new Map(buckets.map((b) => [b.key, b]));
      for (const inv of db.invoices) {
        const d = new Date(inv.date);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const bucket = map.get(key);
        if (bucket) bucket.sales += inv.grandTotal;
      }
      for (const exp of db.expenses) {
        const d = new Date(exp.date);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const bucket = map.get(key);
        if (bucket) bucket.expenses += exp.amount;
      }
      return buckets;
    }
  }, [db.invoices, db.expenses, chartRange]);

  // Best-Selling Products
  const bestSellers = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; sku: string; units: number; revenue: number }
    >();
    for (const inv of db.invoices) {
      for (const item of inv.items) {
        const existing = map.get(item.productId) || {
          id: item.productId,
          name: item.productName,
          sku: item.sku,
          units: 0,
          revenue: 0,
        };
        existing.units += item.quantity;
        existing.revenue += item.lineTotal;
        map.set(item.productId, existing);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
  }, [db.invoices]);

  const recentInvoices = db.invoices.slice(0, 6);
  const recentCustomers = db.customers.slice(0, 6);

  const gridStroke = theme === 'dark' ? '#1F2937' : '#E5E7EB';
  const axisTickColor = theme === 'dark' ? '#9CA3AF' : '#6B7280';

  return (
    <div className="space-y-6">
      {/* Quick Counter Action Strip */}
      <section className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-base sm:text-lg text-[#111827] dark:text-white">
            {db.settings.shopName} · Counter Overview
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Launch Quick Billing popup for instant checkout or add unlisted garments on the spot
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setQuickBillingOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] text-[#111827] font-display font-extrabold text-xs sm:text-sm transition-colors whitespace-nowrap cursor-pointer"
          >
            <Zap className="w-4 h-4" />
            Quick Billing Popup
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pos')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 whitespace-nowrap cursor-pointer"
          >
            Full POS Screen <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Sales Performance Row (Focal Anchor) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#111827] dark:bg-[#111827] text-white rounded-2xl p-5 border border-gray-800 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">Today&apos;s Sales</span>
            <TrendingUp className="w-4 h-4 text-[#F5CC18]" />
          </div>
          <div className="mt-3 font-mono text-2xl sm:text-3xl font-bold text-[#F5CC18] tabular-nums">
            {formatINR(metrics.todaySales)}
          </div>
          <div className="mt-2 text-xs text-gray-400 flex items-center justify-between">
            <span>Counter billing today</span>
            <button
              type="button"
              onClick={() => setQuickBillingOpen(true)}
              className="text-[#F5CC18] hover:underline font-medium inline-flex items-center gap-0.5 cursor-pointer"
            >
              Quick Bill <Zap className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-gray-200 dark:border-gray-800">
          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
            Weekly Sales (7 Days)
          </span>
          <div className="mt-3 font-mono text-2xl sm:text-3xl font-bold text-[#111827] dark:text-white tabular-nums">
            {formatINR(metrics.weeklySales)}
          </div>
          <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Rolling 7-day showroom revenue
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-gray-200 dark:border-gray-800">
          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
            Monthly Sales
          </span>
          <div className="mt-3 font-mono text-2xl sm:text-3xl font-bold text-[#111827] dark:text-white tabular-nums">
            {formatINR(metrics.monthlySales)}
          </div>
          <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Current calendar month total
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-gray-200 dark:border-gray-800">
          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
            Yearly Sales ({new Date().getFullYear()})
          </span>
          <div className="mt-3 font-mono text-2xl sm:text-3xl font-bold text-[#111827] dark:text-white tabular-nums">
            {formatINR(metrics.yearlySales)}
          </div>
          <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            {db.invoices.length} invoices generated
          </div>
        </div>
      </section>

      {/* Secondary KPI Grid: Profit, Stock, Purchases, Expenses & Dues */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500 dark:text-gray-400">Gross Profit</div>
          <div className="mt-1.5 font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatINR(metrics.grossProfit)}
          </div>
          <div className="mt-1 text-[11px] text-gray-400">Sales minus COGS</div>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500 dark:text-gray-400">Net Profit</div>
          <div
            className={`mt-1.5 font-mono text-lg font-bold tabular-nums ${
              metrics.netProfit >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatINR(metrics.netProfit)}
          </div>
          <div className="mt-1 text-[11px] text-gray-400">After operating expenses</div>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500 dark:text-gray-400">Operating Expenses</div>
          <div className="mt-1.5 font-mono text-lg font-bold text-[#111827] dark:text-white tabular-nums">
            {formatINR(metrics.operatingExpenses)}
          </div>
          <div className="mt-1 text-[11px] text-gray-400">{db.expenses.length} recorded bills</div>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500 dark:text-gray-400">Total Purchases</div>
          <div className="mt-1.5 font-mono text-lg font-bold text-[#111827] dark:text-white tabular-nums">
            {formatINR(metrics.totalPurchases)}
          </div>
          <div className="mt-1 text-[11px] text-gray-400">{db.purchases.length} supplier bills</div>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500 dark:text-gray-400">Stock Valuation</div>
          <div className="mt-1.5 font-mono text-lg font-bold text-[#111827] dark:text-white tabular-nums">
            {formatINR(metrics.stockValuationCost)}
          </div>
          <div className="mt-1 text-[11px] text-gray-400">
            Retail: {formatINR(metrics.stockValuationRetail)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800">
          <div className="text-xs text-gray-500 dark:text-gray-400">Available Stock</div>
          <div className="mt-1.5 font-mono text-lg font-bold text-[#111827] dark:text-white tabular-nums">
            {formatNumberIN(metrics.availableStock)} pcs
          </div>
          <div className="mt-1 text-[11px] text-gray-400">{db.products.length} styles tracked</div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('inventory')}
          className="text-left bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800 hover:border-[#F5CC18] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
            <span>Low-Stock Alerts</span>
            {metrics.lowStockAlerts > 0 && (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            )}
          </div>
          <div
            className={`mt-1.5 font-mono text-lg font-bold tabular-nums ${
              metrics.lowStockAlerts > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {metrics.lowStockAlerts} variants
          </div>
          <div className="mt-1 text-[11px] text-gray-400">Click to review stock</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('customers')}
          className="text-left bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800 hover:border-[#F5CC18] transition-colors cursor-pointer"
        >
          <div className="text-xs text-gray-500 dark:text-gray-400">Total Customers</div>
          <div className="mt-1.5 font-mono text-lg font-bold text-[#111827] dark:text-white tabular-nums">
            {formatNumberIN(metrics.totalCustomers)}
          </div>
          <div className="mt-1 text-[11px] text-gray-400">Active CRM profiles</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('invoices')}
          className="text-left bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800 hover:border-[#F5CC18] transition-colors cursor-pointer"
        >
          <div className="text-xs text-gray-500 dark:text-gray-400">Pending Customer Dues</div>
          <div
            className={`mt-1.5 font-mono text-lg font-bold tabular-nums ${
              metrics.pendingCustomerBalances > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {formatINR(metrics.pendingCustomerBalances)}
          </div>
          <div className="mt-1 text-[11px] text-gray-400">Receivable from bills</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('purchases')}
          className="text-left bg-white dark:bg-[#111827] rounded-xl p-4 border border-gray-200 dark:border-gray-800 hover:border-[#F5CC18] transition-colors cursor-pointer"
        >
          <div className="text-xs text-gray-500 dark:text-gray-400">Supplier Dues</div>
          <div
            className={`mt-1.5 font-mono text-lg font-bold tabular-nums ${
              metrics.supplierDues > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {formatINR(metrics.supplierDues)}
          </div>
          <div className="mt-1 text-[11px] text-gray-400">Payable to vendors</div>
        </button>
      </section>

      {/* Main Chart + Best-Selling Products */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg text-[#111827] dark:text-white">
                Sales vs. Operating Expenses
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Revenue and expense trends across the selected timeframe
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-1 rounded-lg bg-gray-100 dark:bg-[#0B0F19]">
                {(
                  [
                    { id: '7d', label: '7 Days' },
                    { id: '30d', label: '30 Days' },
                    { id: '12m', label: '12 Months' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setChartRange(opt.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      chartRange === opt.id
                        ? 'bg-[#F5CC18] text-[#111827]'
                        : 'text-gray-600 dark:text-gray-400 hover:text-[#111827] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center p-1 rounded-lg bg-gray-100 dark:bg-[#0B0F19]">
                <button
                  type="button"
                  onClick={() => setChartMode('bar')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    chartMode === 'bar'
                      ? 'bg-white dark:bg-gray-800 text-[#111827] dark:text-white shadow-xs'
                      : 'text-gray-500 dark:text-gray-400'
                  }`}
                >
                  Bar
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('area')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    chartMode === 'area'
                      ? 'bg-white dark:bg-gray-800 text-[#111827] dark:text-white shadow-xs'
                      : 'text-gray-500 dark:text-gray-400'
                  }`}
                >
                  Line
                </button>
              </div>
            </div>
          </div>

          <div className="h-72 sm:h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'bar' ? (
                <BarChart data={chartData} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={16}
                  />
                  <YAxis
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                  />
                  <Tooltip
                    formatter={(value) => formatINR(Number(value ?? 0))}
                    contentStyle={{
                      backgroundColor: theme === 'dark' ? '#111827' : '#FFFFFF',
                      borderColor: theme === 'dark' ? '#374151' : '#E5E7EB',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="sales"
                    name="Sales (₹)"
                    fill="#F5CC18"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="expenses"
                    name="Expenses (₹)"
                    fill={theme === 'dark' ? '#6B7280' : '#111827'}
                    radius={[5, 5, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              ) : (
                <AreaChart data={chartData} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={16}
                  />
                  <YAxis
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                  />
                  <Tooltip
                    formatter={(value) => formatINR(Number(value ?? 0))}
                    contentStyle={{
                      backgroundColor: theme === 'dark' ? '#111827' : '#FFFFFF',
                      borderColor: theme === 'dark' ? '#374151' : '#E5E7EB',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    name="Sales (₹)"
                    stroke="#D9AE00"
                    strokeWidth={2.5}
                    fill="#F5CC18"
                    fillOpacity={0.22}
                  />
                  <Area
                    type="monotone"
                    dataKey="expenses"
                    name="Expenses (₹)"
                    stroke={theme === 'dark' ? '#9CA3AF' : '#111827'}
                    strokeWidth={2}
                    fill={theme === 'dark' ? '#9CA3AF' : '#111827'}
                    fillOpacity={0.12}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Best-Selling Products */}
        <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg text-[#111827] dark:text-white">
                Best-Selling Garments
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Top performers by billed revenue
              </p>
            </div>
            <ShoppingBag className="w-4 h-4 text-gray-400" />
          </div>

          {bestSellers.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-gray-400 py-8">
              No sales recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-gray-800 flex-1">
              {bestSellers.map((item, idx) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-bold text-gray-400 w-5 shrink-0">
                      0{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#111827] dark:text-white truncate">
                        {item.name}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                        {item.sku} · {item.units} pcs sold
                      </div>
                    </div>
                  </div>
                  <div className="font-mono text-sm font-bold text-[#111827] dark:text-white tabular-nums shrink-0">
                    {formatINR(item.revenue)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recent Invoices & Recent Customers */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Recent Invoices */}
        <div className="xl:col-span-2 bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          <div className="p-5 flex items-center justify-between border-b border-gray-100 dark:border-gray-800">
            <div>
              <h2 className="font-display font-bold text-base text-[#111827] dark:text-white">
                Recent Invoices
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Click any bill to preview PDF or share on WhatsApp
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('invoices')}
              className="text-xs font-semibold text-[#111827] dark:text-[#F5CC18] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              View All <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800 text-left text-xs text-gray-500 dark:text-gray-400">
                  <th className="py-3 px-5 font-medium">Invoice</th>
                  <th className="py-3 px-4 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Payment</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {recentInvoices.map((inv) => (
                  <tr
                    key={inv.id}
                    className="hover:bg-gray-50 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3 px-5 font-mono text-xs font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#111827] dark:text-white truncate max-w-[160px]">
                        {inv.customerName}
                      </div>
                      <div className="text-xs text-gray-400 font-mono">
                        {inv.items.reduce((s, i) => s + i.quantity, 0)} items
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {formatDate(inv.date)}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span className="text-gray-700 dark:text-gray-300 font-medium">
                        {inv.paymentMethod}
                      </span>
                      <span className="text-gray-400"> · </span>
                      <span
                        className={
                          inv.status === 'Paid'
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : inv.status === 'Returned'
                            ? 'text-gray-500 dark:text-gray-400 font-semibold'
                            : inv.status === 'Partial'
                            ? 'text-amber-600 dark:text-amber-400 font-semibold'
                            : 'text-red-600 dark:text-red-400 font-semibold'
                        }
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[#111827] dark:text-white tabular-nums whitespace-nowrap">
                      {formatINR(inv.grandTotal)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openInvoicePreview(inv.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#111827] dark:text-[#F5CC18] hover:underline cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Customers */}
        <div className="bg-white dark:bg-[#111827] rounded-2xl border border-gray-200 dark:border-gray-800 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display font-bold text-base text-[#111827] dark:text-white">
                Recent Customers
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">Latest CRM additions</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('customers')}
              className="text-xs font-semibold text-[#111827] dark:text-[#F5CC18] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              CRM <Users className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-gray-100 dark:divide-gray-800 flex-1">
            {recentCustomers.map((cust) => {
              const custInvoices = db.invoices.filter((i) => i.customerId === cust.id);
              const spend = custInvoices.reduce((s, i) => s + i.grandTotal, 0);
              const due = custInvoices.reduce((s, i) => s + i.balanceDue, 0);
              return (
                <div key={cust.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#111827] dark:text-white truncate">
                      {cust.name}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                      {cust.mobile} · {custInvoices.length} bills
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs font-bold text-[#111827] dark:text-white tabular-nums">
                      {formatINR(spend)}
                    </div>
                    {due > 0 && (
                      <div className="font-mono text-[11px] font-semibold text-red-600 dark:text-red-400 tabular-nums">
                        Due {formatINR(due)}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <QuickBillingModal
        open={quickBillingOpen}
        onClose={() => setQuickBillingOpen(false)}
      />
    </div>
  );
};
