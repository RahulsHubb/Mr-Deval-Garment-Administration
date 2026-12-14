import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutDashboard,
  ShoppingBag,
  FileText,
  Shirt,
  Users,
  Truck,
  RotateCcw,
  Wallet,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Plus,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { NavTab } from '../types/store';

interface NavItem {
  id: NavTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pos', label: 'POS Billing', icon: ShoppingBag },
  { id: 'invoices', label: 'Invoices', icon: FileText },
  { id: 'inventory', label: 'Inventory', icon: Shirt },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'purchases', label: 'Purchases & Suppliers', icon: Truck },
  { id: 'returns', label: 'Returns & Exchanges', icon: RotateCcw },
  { id: 'expenses', label: 'Expenses', icon: Wallet },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings & Backup', icon: Settings },
];

const TAB_TITLES: Record<NavTab, { section: string; title: string }> = {
  dashboard: { section: 'Overview', title: 'Analytics Dashboard' },
  pos: { section: 'Counter', title: 'Fast POS Billing' },
  invoices: { section: 'Sales', title: 'Invoice History' },
  inventory: { section: 'Catalog', title: 'Clothing Inventory & Variants' },
  customers: { section: 'CRM', title: 'Customer Directory' },
  purchases: { section: 'Procurement', title: 'Purchases & Suppliers' },
  returns: { section: 'After-Sales', title: 'Returns & Exchanges' },
  expenses: { section: 'Accounts', title: 'Operating Expenses' },
  reports: { section: 'Finance', title: 'Business Reports' },
  settings: { section: 'System', title: 'Store Settings & Backup' },
};

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    db,
    activeTab,
    setActiveTab,
    theme,
    toggleTheme,
    logout,
    toasts,
    dismissToast,
  } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const lowStockCount = db.products.reduce(
    (count, product) =>
      count +
      product.variants.filter((v) => v.stock <= product.lowStockThreshold).length,
    0
  );

  const currentMeta = TAB_TITLES[activeTab];

  const handleNavClick = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#111827] dark:bg-[#090D16] text-gray-200 select-none">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('dashboard')}
          className="flex items-center gap-3 text-left min-w-0 cursor-pointer"
        >
          <div className="w-9 h-9 rounded-lg bg-[#F5CC18] text-[#111827] font-display font-extrabold text-sm flex items-center justify-center shrink-0">
            MD
          </div>
          <div className="min-w-0">
            <div className="font-display font-extrabold text-sm tracking-tight text-white truncate">
              {db.settings.shopName}
            </div>
            <div className="text-[11px] text-gray-400 truncate">
              {db.settings.gstEnabled ? 'GST Mode Active' : 'Non-GST Receipt Mode'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-gray-400 hover:text-white rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#F5CC18] text-[#111827] font-semibold'
                  : 'text-gray-300 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-[#111827]' : 'text-gray-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'inventory' && lowStockCount > 0 && (
                <span
                  className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                    isActive ? 'text-[#111827]' : 'text-[#F5CC18]'
                  }`}
                >
                  {lowStockCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer Admin Controls */}
      <div className="p-3 border-t border-white/10 space-y-1.5 shrink-0">
        <div className="px-3 py-2 flex items-center justify-between text-xs text-gray-400">
          <span className="truncate font-medium text-gray-200">{db.settings.ownerName}</span>
          <span>Owner</span>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-gray-300 hover:text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full flex bg-[#F9FAFB] dark:bg-[#0B0F19] text-[#111827] dark:text-[#F9FAFB]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-gray-800/80 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/60 z-40 lg:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-y-0 left-0 w-72 z-50 lg:hidden shadow-2xl"
            >
              {renderSidebarContent()}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#111827]/95 backdrop-blur border-b border-gray-200 dark:border-gray-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-gray-400 dark:text-gray-500 whitespace-nowrap">
                {currentMeta.section}
              </span>
              <span className="hidden sm:inline text-gray-300 dark:text-gray-700">/</span>
              <h1 className="font-display font-bold text-base sm:text-lg text-[#111827] dark:text-white truncate">
                {currentMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light or dark mode"
              className="p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-[#0B0F19] text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#F5CC18]" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {activeTab !== 'pos' && (
              <button
                type="button"
                onClick={() => setActiveTab('pos')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] text-[#111827] font-display font-bold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>New Sale</span>
              </button>
            )}
          </div>
        </header>

        {/* Viewport Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Toast Notifications */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#111827] dark:bg-white text-white dark:text-[#111827] shadow-lg border border-gray-800 dark:border-gray-200 text-sm font-medium"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {toast.type === 'success' && (
                  <CheckCircle2 className="w-4 h-4 text-[#F5CC18] dark:text-emerald-600 shrink-0" />
                )}
                {toast.type === 'error' && (
                  <AlertCircle className="w-4 h-4 text-red-400 dark:text-red-600 shrink-0" />
                )}
                {toast.type === 'info' && (
                  <Info className="w-4 h-4 text-sky-400 dark:text-sky-600 shrink-0" />
                )}
                <span className="truncate">{toast.message}</span>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss message"
                className="text-gray-400 hover:text-white dark:hover:text-gray-900 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};
