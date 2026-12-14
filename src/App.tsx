/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { LoginView } from './components/LoginView';
import { Layout } from './components/Layout';
import { InvoiceModal } from './components/InvoiceModal';
import { DashboardPage } from './pages/DashboardPage';
import { PosPage } from './pages/PosPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { InventoryPage } from './pages/InventoryPage';
import { CustomersPage } from './pages/CustomersPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { ReturnsPage } from './pages/ReturnsPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const AppShell: React.FC = () => {
  const { isAuthenticated, activeTab } = useStore();

  if (!isAuthenticated) {
    return <LoginView />;
  }

  return (
    <>
      <Layout>
        {activeTab === 'dashboard' && <DashboardPage />}
        {activeTab === 'pos' && <PosPage />}
        {activeTab === 'invoices' && <InvoicesPage />}
        {activeTab === 'inventory' && <InventoryPage />}
        {activeTab === 'customers' && <CustomersPage />}
        {activeTab === 'purchases' && <PurchasesPage />}
        {activeTab === 'returns' && <ReturnsPage />}
        {activeTab === 'expenses' && <ExpensesPage />}
        {activeTab === 'reports' && <ReportsPage />}
        {activeTab === 'settings' && <SettingsPage />}
      </Layout>
      <InvoiceModal />
    </>
  );
};

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
