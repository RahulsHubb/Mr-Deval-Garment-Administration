import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Lock, Mail, ArrowRight, Eye, EyeOff, Sun, Moon, ShieldCheck, Store } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const LoginView: React.FC = () => {
  const { login, theme, toggleTheme, db } = useStore();
  const [email, setEmail] = useState('admin@mrdevalgarments.in');
  const [password, setPassword] = useState('deval@2026');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Please enter your admin email and password.');
      return;
    }
    if (password.length < 4) {
      setError('Password must be at least 4 characters.');
      return;
    }
    setError('');
    login(email.trim());
  };

  return (
    <div className="min-h-screen w-full bg-[#F9FAFB] dark:bg-[#0B0F19] flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="lg:w-[46%] xl:w-[48%] bg-[#111827] text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#F5CC18]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-20 w-80 h-80 rounded-full bg-[#F5CC18]/8 blur-3xl"
        />

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#F5CC18] text-[#111827] flex items-center justify-center font-display font-extrabold text-lg tracking-tight shrink-0">
              MD
            </div>
            <div>
              <span className="font-display font-extrabold text-lg tracking-tight text-white block leading-none">
                {db.settings.shopName}
              </span>
              <span className="text-xs text-gray-400 mt-1 block">
                Retail POS &amp; Shop Management
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="lg:hidden p-2.5 rounded-lg bg-white/10 text-gray-200 hover:bg-white/15 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 my-12 lg:my-0 max-w-lg"
        >
          <p className="text-xs font-medium text-[#F5CC18] tracking-wide mb-3">
            Internal Store Operations Terminal
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight [text-wrap:balance]">
            Counter billing, variant stock &amp; showroom accounts in one place.
          </h1>
          <p className="mt-4 text-sm sm:text-base text-gray-300 leading-relaxed">
            Built for daily retail counter operations across Men&apos;s, Women&apos;s, and Girls&apos; apparel — with GST/Non-GST PDF invoicing, WhatsApp bill sharing, and real-time Size &amp; Colour stock tracking.
          </p>

          <div className="mt-10 grid grid-cols-3 gap-6 pt-8 border-t border-white/10">
            <div>
              <div className="font-mono text-2xl font-bold text-[#F5CC18] tabular-nums">
                {db.products.length}
              </div>
              <div className="text-xs text-gray-400 mt-1">Catalog Styles</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold text-white tabular-nums">
                {db.products.reduce(
                  (sum, p) => sum + p.variants.reduce((vs, v) => vs + v.stock, 0),
                  0
                )}
              </div>
              <div className="text-xs text-gray-400 mt-1">Units in Stock</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold text-white tabular-nums">
                {db.customers.length}
              </div>
              <div className="text-xs text-gray-400 mt-1">CRM Profiles</div>
            </div>
          </div>
        </motion.div>

        <div className="relative z-10 flex items-center justify-between text-xs text-gray-400">
          <span>{db.settings.cityStatePin}</span>
          <span>Authorized Store Admin Only</span>
        </div>
      </div>

      {/* Right Login Form Panel */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-12 lg:p-16">
        <div className="hidden lg:flex justify-end">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-[#F5CC18]" /> Light Mode
              </>
            ) : (
              <>
                <Moon className="w-4 h-4" /> Dark Mode
              </>
            )}
          </button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md mx-auto my-auto py-8"
        >
          <div className="mb-8">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">
              <Store className="w-4 h-4 text-[#F5CC18]" />
              <span>Owner &amp; Cashier Access</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111827] dark:text-white tracking-tight">
              Sign in to Admin Desk
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1.5">
              Demo credentials are pre-filled so you can open the showroom POS immediately.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-800 rounded-2xl p-6 sm:p-8 space-y-5"
          >
            {error && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@mrdevalgarments.in"
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700 text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#F5CC18] focus:border-[#F5CC18] transition-shadow"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full pl-10 pr-11 py-2.5 text-sm rounded-xl bg-gray-50 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-700 text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#F5CC18] focus:border-[#F5CC18] transition-shadow"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#F5CC18] hover:bg-[#E0B80C] active:scale-[0.99] text-[#111827] font-display font-bold text-sm transition-all cursor-pointer"
            >
              <span>Open POS &amp; Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="pt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Local Offline-Ready Storage
              </span>
              <span className="font-mono">PIN: deval@2026</span>
            </div>
          </form>
        </motion.div>

        <div className="text-center text-xs text-gray-400 dark:text-gray-500">
          MR. DEVAL GARMENTS · Internal Retail Management Suite
        </div>
      </div>
    </div>
  );
};
