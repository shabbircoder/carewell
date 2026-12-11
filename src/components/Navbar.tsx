import React, { useEffect, useMemo, useState } from 'react';
import { Menu, Play, X } from 'lucide-react';

export type AppView = 'storefront' | 'catalog' | 'account' | 'admin' | 'reports';

interface NavbarProps {
  storeName: string;
  isAuthenticated: boolean;
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  onOpenAuth: (mode: 'signup' | 'login') => void;
  onOpenDemo: () => void;
  onNavigateSection: (sectionId: string) => void;
}

interface NavItem {
  id: string;
  label: string;
  isActive?: boolean;
  isAccent?: boolean;
  onClick: () => void;
}

const scrollToTop = () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

export const Navbar: React.FC<NavbarProps> = ({
  storeName,
  isAuthenticated,
  activeView,
  onChangeView,
  onOpenAuth,
  onOpenDemo,
  onNavigateSection,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isStaffArea =
    isAuthenticated && (activeView === 'admin' || activeView === 'reports');

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [activeView, isAuthenticated]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const navItems: NavItem[] = useMemo(() => {
    const handlePublicSectionNav = (sectionId: string) => {
      if (activeView !== 'storefront') {
        onChangeView('storefront');
        setTimeout(() => onNavigateSection(sectionId), 60);
      } else {
        onNavigateSection(sectionId);
      }
    };

    if (!isAuthenticated && activeView === 'account') {
      return [
        {
          id: 'sample-storefront',
          label: 'Sample Storefront',
          onClick: () => {
            onChangeView('storefront');
            scrollToTop();
          },
        },
        {
          id: 'all-inventory',
          label: 'All Inventory',
          onClick: () => {
            onChangeView('catalog');
            scrollToTop();
          },
        },
        {
          id: 'owner-login',
          label: 'Owner Login',
          isAccent: true,
          onClick: () => onOpenAuth('login'),
        },
      ];
    }

    if (!isAuthenticated) {
      return [
        {
          id: 'medicines',
          label: 'Medicines',
          onClick: () => handlePublicSectionNav('medicines'),
        },
        {
          id: 'all-inventory',
          label: 'All Inventory',
          isActive: activeView === 'catalog',
          onClick: () => {
            onChangeView('catalog');
            scrollToTop();
          },
        },
        {
          id: 'categories',
          label: 'Categories',
          onClick: () => {
            if (activeView === 'catalog') {
              onNavigateSection('catalog-categories');
            } else {
              handlePublicSectionNav('categories');
            }
          },
        },
        {
          id: 'pharmacy-care',
          label: 'Pharmacy Care',
          onClick: () => handlePublicSectionNav('care'),
        },
        {
          id: 'owner-login',
          label: 'Owner Login',
          onClick: () => onOpenAuth('login'),
        },
      ];
    }

    if (isStaffArea || activeView === 'account') {
      return [
        {
          id: 'stock-inventory',
          label: 'Stock Inventory',
          isActive: activeView === 'admin',
          onClick: () => {
            onChangeView('admin');
            scrollToTop();
          },
        },
        {
          id: 'add-medicine',
          label: 'Add Medicine',
          onClick: () => {
            if (activeView !== 'admin') {
              onChangeView('admin');
              setTimeout(() => onNavigateSection('admin-add'), 60);
            } else {
              onNavigateSection('admin-add');
            }
          },
        },
        {
          id: 'sales-reports',
          label: 'Sales & Reports',
          isActive: activeView === 'reports',
          onClick: () => {
            onChangeView('reports');
            scrollToTop();
          },
        },
        {
          id: 'store-profile',
          label: 'Store Profile',
          isActive: activeView === 'account',
          onClick: () => {
            onChangeView('account');
            scrollToTop();
          },
        },
      ];
    }

    return [
      {
        id: 'medicines',
        label: 'Medicines',
        onClick: () => handlePublicSectionNav('medicines'),
      },
      {
        id: 'all-inventory',
        label: 'All Inventory',
        isActive: activeView === 'catalog',
        onClick: () => {
          onChangeView('catalog');
          scrollToTop();
        },
      },
      {
        id: 'categories',
        label: 'Categories',
        onClick: () => {
          if (activeView === 'catalog') {
            onNavigateSection('catalog-categories');
          } else {
            handlePublicSectionNav('categories');
          }
        },
      },
      {
        id: 'sales-reports',
        label: 'Sales & Reports',
        onClick: () => {
          onChangeView('reports');
          scrollToTop();
        },
      },
      {
        id: 'store-profile',
        label: 'Store Profile',
        onClick: () => {
          onChangeView('account');
          scrollToTop();
        },
      },
    ];
  }, [isAuthenticated, activeView, isStaffArea, onChangeView, onOpenAuth, onNavigateSection]);

  const handlePrimaryAction = () => {
    setMobileMenuOpen(false);
    if (!isAuthenticated) {
      onOpenDemo();
    } else if (isStaffArea || activeView === 'account') {
      onChangeView('storefront');
    } else {
      onChangeView('admin');
    }
  };

  const primaryActionLabel = !isAuthenticated
    ? 'Watch Demo'
    : isStaffArea || activeView === 'account'
    ? 'Back to Store'
    : 'Admin Panel';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-4 lg:gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onChangeView(isAuthenticated ? 'admin' : 'storefront');
            scrollToTop();
          }}
          className="min-w-0 flex-1 lg:flex-none text-left text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap lg:max-w-[240px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] rounded"
        >
          <span className="block truncate">{storeName}</span>
        </button>

        {/* Zone 2: Desktop single-line nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 xl:gap-7 text-sm font-medium text-slate-600"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer underline-offset-4 ${
                item.isActive || item.isAccent
                  ? 'text-[#0D7A6F] font-semibold underline'
                  : 'hover:text-slate-900 hover:underline'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Primary action + mobile menu toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="px-3 py-2 sm:px-4 text-xs sm:text-sm font-medium text-white bg-[#0D7A6F] hover:bg-[#0A6259] rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0D7A6F]"
          >
            {!isAuthenticated && <Play className="w-3.5 h-3.5 fill-current shrink-0" />}
            <span>{primaryActionLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-menu"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F]"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Responsive Mobile & Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-nav-menu"
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-slate-200 bg-white px-4 sm:px-6 py-3 shadow-sm max-h-[calc(100vh-4rem)] overflow-y-auto"
        >
          <div className="max-w-7xl mx-auto flex flex-col divide-y divide-slate-100">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  item.onClick();
                }}
                className={`w-full min-h-[44px] py-2.5 px-2 text-left text-sm font-medium transition-colors flex items-center justify-between cursor-pointer rounded-md ${
                  item.isActive || item.isAccent
                    ? 'text-[#0D7A6F] font-semibold bg-[#F0F9F7]'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
};
