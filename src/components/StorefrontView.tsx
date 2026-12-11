import React, { useMemo, useState } from 'react';
import {
  Search,
  X,
  ArrowRight,
  Clock,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import {
  Medicine,
  MedicineCategory,
  StoreOwnerAccount,
  getSellingPrice,
} from '../types/medicine';

interface StorefrontViewProps {
  activeStore: StoreOwnerAccount;
  isAuthenticated: boolean;
  medicines: Medicine[];
  categories: string[];
  onOpenAdmin: () => void;
  onOpenFullDirectory: () => void;
  onOpenAccount: (mode?: 'signup' | 'login') => void;
}

const HOME_DIRECTORY_LIMIT = 12;

const HERO_IMAGE = '/src/assets/images/hero_pharmacy_counter_1796874645960.jpg';
const CONSULT_IMAGE = '/src/assets/images/care_pharmacist_consult_1796874647213.jpg';
const WELLNESS_IMAGE = '/src/assets/images/pharmacy_wellness_kits_1796874647615.jpg';

export const StorefrontView: React.FC<StorefrontViewProps> = ({
  activeStore,
  isAuthenticated,
  medicines,
  categories,
  onOpenAdmin,
  onOpenFullDirectory,
  onOpenAccount,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    'All' | MedicineCategory
  >('All');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const filteredMedicines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return medicines.filter((med) => {
      if (selectedCategory !== 'All' && med.category !== selectedCategory) {
        return false;
      }
      if (inStockOnly && med.stock <= 0) {
        return false;
      }
      if (!q) return true;
      return (
        med.name.toLowerCase().includes(q) ||
        med.genericName.toLowerCase().includes(q) ||
        med.category.toLowerCase().includes(q) ||
        med.form.toLowerCase().includes(q)
      );
    });
  }, [medicines, searchQuery, selectedCategory, inStockOnly]);

  const visibleMedicines = useMemo(
    () => filteredMedicines.slice(0, HOME_DIRECTORY_LIMIT),
    [filteredMedicines]
  );

  const handleHeroSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const el = document.getElementById('medicines');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const getStockDisplay = (stock: number) => {
    if (stock <= 0) {
      return {
        label: 'Out of Stock',
        detail: '0 units left',
        textClass: 'text-[#B91C1C]',
      };
    }
    if (stock <= 10) {
      return {
        label: 'Low Stock',
        detail: `${stock} units left`,
        textClass: 'text-[#B45309]',
      };
    }
    return {
      label: 'In Stock',
      detail: `${stock} units available`,
      textClass: 'text-[#15803D]',
    };
  };

  const renderFallback = (title: string) => (
    <div className="w-full h-full min-h-[260px] bg-gradient-to-br from-slate-100 to-slate-200 flex flex-col items-center justify-center p-8 text-center">
      <ShieldCheck className="w-8 h-8 text-[#0D7A6F] mb-3" />
      <p className="text-sm font-medium text-slate-700">{title}</p>
    </div>
  );

  return (
    <main>
      {/* Section 1: Hero & Prominent Medicine Search Bar */}
      <section className="bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-slate-500 mb-3">
                {activeStore.storeName} · Live Counter Inventory
              </p>
              <h1
                className="font-bold tracking-tight text-slate-900 text-balance"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.35rem)', lineHeight: 1.1 }}
              >
                Check medicine availability before you step out.
              </h1>
              <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                Search our live dispensary stock by brand name, salt composition, or health category before visiting our pharmacy counter.
              </p>

              {/* Hero Live Search Bar */}
              <form
                onSubmit={handleHeroSearchSubmit}
                className="mt-8 flex flex-col sm:flex-row gap-3"
              >
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search medicine name or salt (e.g. Paracetamol, Cetirizine)..."
                    aria-label="Search medicine name or salt"
                    className="w-full pl-10 pr-9 py-3 text-sm bg-[#F7F9FA] border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="px-5 py-3 bg-[#0D7A6F] hover:bg-[#0A6259] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Check Stock</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {/* Quick search suggestions as plain interactive links */}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                <span>Popular searches:</span>
                {['Paracetamol 650mg', 'Amoxycillin', 'Vitamin D3', 'Cetirizine'].map(
                  (term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setSearchQuery(term);
                        document
                          .getElementById('medicines')
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="text-[#0D7A6F] hover:underline underline-offset-4 font-medium whitespace-nowrap cursor-pointer"
                    >
                      {term}
                    </button>
                  )
                )}
              </div>

              {!isAuthenticated && (
                <p className="mt-5 text-xs text-slate-500">
                  Own a medical store?{' '}
                  <button
                    type="button"
                    onClick={() => onOpenAccount('signup')}
                    className="text-[#0D7A6F] font-semibold hover:underline underline-offset-4 cursor-pointer"
                  >
                    Create your store account
                  </button>{' '}
                  or{' '}
                  <button
                    type="button"
                    onClick={() => onOpenAccount('login')}
                    className="text-[#0D7A6F] font-semibold hover:underline underline-offset-4 cursor-pointer"
                  >
                    Sign in
                  </button>{' '}
                  to manage your own inventory.
                </p>
              )}
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] lg:min-h-[400px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                {imgErrors.hero ? (
                  renderFallback('CareWell Medicals Dispensary Counter')
                ) : (
                  <img
                    src={HERO_IMAGE}
                    alt="Modern CareWell Medicals dispensary counter with organized shelves and pharmacist"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setImgErrors((prev) => ({ ...prev, hero: true }))
                    }
                    className="w-full h-full lg:h-full object-cover"
                  />
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Store Highlights Strip below hero split */}
          <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                100% Authentic Batches
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Sourced directly from authorized distributors
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Live Stock Visibility
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Real-time shelf counts updated by our staff
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                In-Store Counter Purchase
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Walk in anytime to collect verified packs directly
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Open Daily 8 AM – 10 PM
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Licensed pharmacist available on duty
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Medicine Catalog & Live Search Results */}
      <section id="medicines" className="py-14 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Medicine Stock Directory
              </h2>
              <p className="text-sm text-slate-600 mt-1 tabular-nums">
                Showing{' '}
                <span className="font-medium text-slate-900">
                  {visibleMedicines.length}
                </span>{' '}
                of{' '}
                <span className="font-medium text-slate-900">
                  {filteredMedicines.length}
                </span>{' '}
                matching medicines
                {medicines.length !== filteredMedicines.length && (
                  <span> ({medicines.length} total in store)</span>
                )}
                {filteredMedicines.length > HOME_DIRECTORY_LIMIT && (
                  <span> · Home preview capped at {HOME_DIRECTORY_LIMIT}</span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0D7A6F] focus:ring-[#0D7A6F]"
                />
                <span className="whitespace-nowrap">In stock only</span>
              </label>
            </div>
          </div>

          {/* Search Bar & Category Filter Strip */}
          <div id="categories" className="mt-6 space-y-4">
            <div className="relative max-w-xl">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by medicine name, composition, or pack form..."
                aria-label="Filter medicines"
                className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear filter"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div
              className="flex items-center gap-1.5 overflow-x-auto pb-1"
              role="tablist"
              aria-label="Medicine categories"
            >
              {(['All', ...categories] as const).map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(category)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 hover:border-slate-300'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Medicine Grid */}
          {medicines.length === 0 ? (
            <div className="mt-10 bg-white border border-slate-200 rounded-xl p-12 text-center">
              <p className="text-base font-semibold text-slate-900">
                No medicines added to {activeStore.storeName} yet
              </p>
              <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
                Open your Store Admin Panel to add your first medicine, tube, lotion, or syrup to live stock.
              </p>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="mt-5 px-4 py-2 bg-[#0D7A6F] hover:bg-[#0A6259] text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                Open Admin Panel & Add Stock
              </button>
            </div>
          ) : filteredMedicines.length === 0 ? (
            <div className="mt-10 bg-white border border-slate-200 rounded-xl p-12 text-center">
              <p className="text-base font-semibold text-slate-900">
                No matching medicines found
              </p>
              <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
                No items matched &ldquo;{searchQuery || selectedCategory}&rdquo;. Try searching by generic salt or clear your filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                  setInStockOnly(false);
                }}
                className="mt-5 px-4 py-2 bg-[#0D7A6F] hover:bg-[#0A6259] text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                Reset Search & Filters
              </button>
            </div>
          ) : (
            <>
              <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {visibleMedicines.map((med) => {
                  const stockInfo = getStockDisplay(med.stock);

                  return (
                    <article
                      key={med.id}
                      className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 hover:border-slate-300"
                    >
                      <div>
                        {/* Quiet unboxed metadata line */}
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-slate-500">
                          <span>{med.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{med.form}</span>
                          {med.requiresPrescription && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-slate-700">
                                Rx Required
                              </span>
                            </>
                          )}
                        </div>

                        <h3 className="mt-2.5 text-lg font-semibold text-slate-900 leading-snug">
                          {med.name}
                        </h3>
                        <p className="mt-1 text-sm text-slate-500 line-clamp-2">
                          {med.genericName}
                        </p>
                      </div>

                      <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                        <div>
                          <div className="flex items-baseline gap-2">
                            <p className="text-base font-bold text-slate-900 tabular-nums">
                              ₹{getSellingPrice(med.price, med.discountPercent).toFixed(2)}
                            </p>
                            {med.discountPercent && med.discountPercent > 0 ? (
                              <span className="text-xs text-slate-400 line-through tabular-nums">
                                ₹{med.price.toFixed(2)}
                              </span>
                            ) : null}
                          </div>
                          {med.discountPercent && med.discountPercent > 0 ? (
                            <p className="text-xs font-medium text-[#0D7A6F] mt-0.5 tabular-nums">
                              {med.discountPercent}% off
                            </p>
                          ) : null}
                        </div>

                        <div className="text-right">
                          <p
                            className={`text-xs font-semibold tabular-nums ${stockInfo.textClass}`}
                          >
                            {stockInfo.label}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                            {stockInfo.detail}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-sm text-slate-600 tabular-nums">
                  {filteredMedicines.length > HOME_DIRECTORY_LIMIT
                    ? `Showing first ${HOME_DIRECTORY_LIMIT} items on home page. View all ${medicines.length} medicines on the complete directory page.`
                    : `Need to sort, switch to table view, or browse all ${medicines.length} items?`}
                </p>
                <button
                  type="button"
                  onClick={onOpenFullDirectory}
                  className="px-5 py-2.5 bg-[#0D7A6F] hover:bg-[#0A6259] text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>View All Medicines ({medicines.length})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Section 3: Pharmacist Care & Store Location */}
      <section
        id="care"
        className="py-14 lg:py-16 bg-white border-t border-slate-200/80"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                {imgErrors.consult ? (
                  renderFallback('Pharmacist Prescription Verification')
                ) : (
                  <img
                    src={CONSULT_IMAGE}
                    alt="Licensed pharmacist inspecting sealed medicine strips at CareWell Medicals"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setImgErrors((prev) => ({ ...prev, consult: true }))
                    }
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-medium text-[#0D7A6F]">
                Pharmacist Guidance & Verification
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                Every prescription checked by a registered pharmacist.
              </h2>
              <p className="text-base text-slate-600 leading-relaxed">
                Whether you are picking up daily chronic-care medication or acute antibiotics, our dispensary team checks batch expiry, dosage clarity, and drug interactions before handing over your pack.
              </p>

              <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Temperature-Controlled Storage
                  </p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Dedicated cold-chain refrigeration for sensitive vials, insulin, and probiotics.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Transparent Generic Alternatives
                  </p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Ask at the counter if a prescribed brand is out of stock for approved salt equivalents.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div
            id="location"
            className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center pt-10 border-t border-slate-200"
          >
            <div className="lg:col-span-6 space-y-5 order-2 lg:order-1">
              <p className="text-xs font-medium text-[#0D7A6F]">
                Visit Our Store
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                Visit our pharmacy counter for direct purchase.
              </h2>
              <p className="text-base text-slate-600 leading-relaxed">
                Check live stock availability above before visiting—all medicines are dispensed directly at our store counter with a dated receipt.
              </p>

              <div className="space-y-3 pt-2 text-sm text-slate-700">
                {activeStore.address && (
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#0D7A6F] mt-0.5 shrink-0" />
                    <span>{activeStore.address}</span>
                  </div>
                )}
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#0D7A6F] mt-0.5 shrink-0" />
                  <span>Monday – Sunday: 8:00 AM to 10:00 PM (Open all days)</span>
                </div>
                {activeStore.mobile && (
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-[#0D7A6F] mt-0.5 shrink-0" />
                    <span className="tabular-nums">{activeStore.mobile}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 order-1 lg:order-2">
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                {imgErrors.wellness ? (
                  renderFallback('Wellness Essentials & First Aid')
                ) : (
                  <img
                    src={WELLNESS_IMAGE}
                    alt="Curated pharmacy wellness packs, blister strips, thermometer, and sterile gauze"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setImgErrors((prev) => ({ ...prev, wellness: true }))
                    }
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-[#F7F9FA] border-t border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <p className="font-semibold text-slate-800 text-sm">
              {activeStore.storeName}
            </p>
            <p className="mt-1">
              © 2026 {activeStore.storeName}. Owner: {activeStore.ownerName}
              {activeStore.mobile ? ` · ${activeStore.mobile}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={onOpenFullDirectory}
              className="hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer"
            >
              All Inventory
            </button>
            {isAuthenticated ? (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="text-[#0D7A6F] font-medium hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
              >
                Staff Admin Panel
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAccount('signup')}
                  className="hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Create Store Account
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAccount('login')}
                  className="text-[#0D7A6F] font-medium hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
                >
                  Owner Login
                </button>
              </>
            )}
          </div>
        </div>
      </footer>
    </main>
  );
};
