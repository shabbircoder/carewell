/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AppView, Navbar } from './components/Navbar';
import { StorefrontView } from './components/StorefrontView';
import { AllMedicinesPage } from './components/AllMedicinesPage';
import { StoreAccountPage } from './components/StoreAccountPage';
import { AdminPanel } from './components/AdminPanel';
import { SalesReportPage } from './components/SalesReportPage';
import { DemoVideoModal } from './components/DemoVideoModal';
import { usePharmacyStore } from './hooks/usePharmacyStore';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('storefront');
  const [authInitialMode, setAuthInitialMode] = useState<'signup' | 'login'>(
    'signup'
  );
  const [isDemoOpen, setIsDemoOpen] = useState(false);

  const {
    isAuthenticated,
    authenticatedStore,
    activeStore,
    medicines,
    counterSales,
    categories,
    createStoreAccount,
    loginStoreAccount,
    updateStoreProfile,
    logout,
    addCategory,
    addMedicine,
    updateStock,
    adjustStock,
    deleteMedicine,
    recordCounterSale,
  } = usePharmacyStore();

  const navigateTo = (view: AppView) => {
    if ((view === 'admin' || view === 'reports') && !isAuthenticated) {
      setAuthInitialMode('login');
      setActiveView('account');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAuthPage = (mode: 'signup' | 'login' = 'signup') => {
    setAuthInitialMode(mode);
    setActiveView('account');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const resolvedView: AppView =
    !isAuthenticated && (activeView === 'admin' || activeView === 'reports')
      ? 'account'
      : activeView;

  return (
    <div className="min-h-screen bg-[#F7F9FA] text-[#0F172A] flex flex-col">
      <Navbar
        storeName={activeStore.storeName}
        isAuthenticated={isAuthenticated}
        activeView={resolvedView}
        onChangeView={navigateTo}
        onOpenAuth={openAuthPage}
        onOpenDemo={() => setIsDemoOpen(true)}
        onNavigateSection={handleNavigateSection}
      />

      <div className="flex-1">
        {resolvedView === 'storefront' && (
          <StorefrontView
            activeStore={activeStore}
            isAuthenticated={isAuthenticated}
            medicines={medicines}
            categories={categories}
            onOpenAdmin={() => navigateTo('admin')}
            onOpenFullDirectory={() => navigateTo('catalog')}
            onOpenAccount={(mode) => openAuthPage(mode ?? 'signup')}
          />
        )}

        {resolvedView === 'catalog' && (
          <AllMedicinesPage
            storeName={activeStore.storeName}
            isAuthenticated={isAuthenticated}
            medicines={medicines}
            categories={categories}
            onBackHome={() => navigateTo('storefront')}
            onOpenAdmin={() => navigateTo('admin')}
            onOpenAuth={() => openAuthPage('login')}
          />
        )}

        {resolvedView === 'account' && (
          <StoreAccountPage
            isAuthenticated={isAuthenticated}
            authenticatedStore={authenticatedStore}
            initialMode={authInitialMode}
            onCreateAccount={createStoreAccount}
            onLogin={loginStoreAccount}
            onUpdateProfile={updateStoreProfile}
            onLogout={async () => {
              await logout();
              openAuthPage('login');
            }}
            onOpenDashboard={() => {
              setActiveView('admin');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBackToStorefront={() => navigateTo('storefront')}
          />
        )}

        {resolvedView === 'admin' && isAuthenticated && (
          <AdminPanel
            activeStore={activeStore}
            medicines={medicines}
            categories={categories}
            onAddCategory={addCategory}
            onAddMedicine={addMedicine}
            onUpdateStock={updateStock}
            onAdjustStock={adjustStock}
            onDeleteMedicine={deleteMedicine}
            onRecordCounterSale={recordCounterSale}
            onOpenReports={() => navigateTo('reports')}
            onOpenAccount={() => navigateTo('account')}
            onLogout={async () => {
              await logout();
              openAuthPage('login');
            }}
          />
        )}

        {resolvedView === 'reports' && isAuthenticated && (
          <SalesReportPage
            counterSales={counterSales}
            categories={categories}
            storeName={activeStore.storeName}
            storePhone={activeStore.mobile}
            storeAddress={activeStore.address}
            onBackToStock={() => navigateTo('admin')}
          />
        )}
      </div>

      <DemoVideoModal
        isOpen={isDemoOpen}
        onClose={() => setIsDemoOpen(false)}
        onGetStarted={() => openAuthPage('signup')}
      />
    </div>
  );
}
