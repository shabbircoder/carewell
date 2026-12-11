import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  LayoutGrid,
  List,
  Search,
  X,
} from 'lucide-react';
import {
  Medicine,
  MedicineCategory,
  getSellingPrice,
} from '../types/medicine';

interface AllMedicinesPageProps {
  storeName?: string;
  isAuthenticated?: boolean;
  medicines: Medicine[];
  categories: string[];
  initialSearch?: string;
  initialCategory?: 'All' | MedicineCategory;
  initialInStockOnly?: boolean;
  onBackHome: () => void;
  onOpenAdmin: () => void;
  onOpenAuth: () => void;
}

type SortOption =
  | 'name_asc'
  | 'price_asc'
  | 'price_desc'
  | 'stock_desc'
  | 'updated_desc';

type ViewMode = 'grid' | 'table';

export const AllMedicinesPage: React.FC<AllMedicinesPageProps> = ({
  storeName = 'CareWell Medicals',
  isAuthenticated = false,
  medicines,
  categories,
  initialSearch = '',
  initialCategory = 'All',
  initialInStockOnly = false,
  onBackHome,
  onOpenAdmin,
  onOpenAuth,
}) => {
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState<
    'All' | MedicineCategory
  >(initialCategory);
  const [inStockOnly, setInStockOnly] = useState(initialInStockOnly);
  const [sortBy, setSortBy] = useState<SortOption>('name_asc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  const inventorySummary = useMemo(() => {
    const inStock = medicines.filter((m) => m.stock > 0).length;
    const outOfStock = medicines.filter((m) => m.stock <= 0).length;
    return {
      total: medicines.length,
      inStock,
      outOfStock,
    };
  }, [medicines]);

  const filteredMedicines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matches = medicines.filter((med) => {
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

    return [...matches].sort((a, b) => {
      if (sortBy === 'name_asc') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'price_asc') {
        return (
          getSellingPrice(a.price, a.discountPercent) -
          getSellingPrice(b.price, b.discountPercent)
        );
      }
      if (sortBy === 'price_desc') {
        return (
          getSellingPrice(b.price, b.discountPercent) -
          getSellingPrice(a.price, a.discountPercent)
        );
      }
      if (sortBy === 'stock_desc') {
        return b.stock - a.stock;
      }
      return (
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
    });
  }, [medicines, searchQuery, selectedCategory, inStockOnly, sortBy]);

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

  const hasActiveFilters =
    searchQuery.trim() !== '' || selectedCategory !== 'All' || inStockOnly;

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setInStockOnly(false);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col">
      <main className="flex-1 py-10 lg:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Page Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0D7A6F] hover:underline underline-offset-4 mb-2 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Home</span>
              </button>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Complete Medicine Directory
              </h1>
              <p className="text-sm text-slate-600 mt-1 tabular-nums">
                Showing{' '}
                <span className="font-semibold text-slate-900">
                  {filteredMedicines.length}
                </span>{' '}
                of{' '}
                <span className="font-semibold text-slate-900">
                  {inventorySummary.total}
                </span>{' '}
                total store items · {inventorySummary.inStock} in stock ·{' '}
                {inventorySummary.outOfStock} out of stock
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div
                className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
                role="group"
                aria-label="Directory layout"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Cards</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>List</span>
                </button>
              </div>
            </div>
          </div>

          {/* Search, Sort & Category Controls */}
          <section id="catalog-categories" className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-xl">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search all medicines by name, composition, syrup, tube, lotion..."
                  aria-label="Search all medicines"
                  className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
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

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => setInStockOnly(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#0D7A6F] focus:ring-[#0D7A6F]"
                  />
                  <span className="whitespace-nowrap">In stock only</span>
                </label>

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="catalog-sort"
                    className="text-xs font-medium text-slate-500 whitespace-nowrap"
                  >
                    Sort by
                  </label>
                  <select
                    id="catalog-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                  >
                    <option value="name_asc">Name (A – Z)</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="stock_desc">Stock: High to Low</option>
                    <option value="updated_desc">Recently Updated</option>
                  </select>
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-xs font-medium text-[#0D7A6F] hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>

            <div
              className="flex items-center gap-1.5 overflow-x-auto pb-1"
              role="tablist"
              aria-label="All medicine categories"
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
          </section>

          {/* Uncapped Full Inventory Listing */}
          {filteredMedicines.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
              <p className="text-base font-semibold text-slate-900">
                No matching medicines found
              </p>
              <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
                No items matched &ldquo;{searchQuery || selectedCategory}&rdquo;.
                Try searching by salt composition or reset filters to view all{' '}
                {medicines.length} items.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 px-4 py-2 bg-[#0D7A6F] hover:bg-[#0A6259] text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                Show All {medicines.length} Medicines
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredMedicines.map((med) => {
                const stockInfo = getStockDisplay(med.stock);

                return (
                  <article
                    key={med.id}
                    className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 hover:border-slate-300"
                  >
                    <div>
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

                      <h2 className="mt-2.5 text-lg font-semibold text-slate-900 leading-snug">
                        {med.name}
                      </h2>
                      <p className="mt-1 text-sm text-slate-500 line-clamp-2">
                        {med.genericName}
                      </p>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <p className="text-base font-bold text-slate-900 tabular-nums">
                            ₹
                            {getSellingPrice(
                              med.price,
                              med.discountPercent
                            ).toFixed(2)}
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
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-3 px-5">Medicine & Composition</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Pack / Form</th>
                      <th className="py-3 px-4">Price</th>
                      <th className="py-3 px-5 text-right">Counter Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredMedicines.map((med) => {
                      const stockInfo = getStockDisplay(med.stock);
                      const netPrice = getSellingPrice(
                        med.price,
                        med.discountPercent
                      );
                      const hasDiscount =
                        typeof med.discountPercent === 'number' &&
                        med.discountPercent > 0;

                      return (
                        <tr
                          key={med.id}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="py-3.5 px-5">
                            <p className="font-semibold text-slate-900">
                              {med.name}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {med.genericName}
                              {med.requiresPrescription ? ' · Rx Required' : ''}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {med.category}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {med.form}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                            <span className="font-semibold text-slate-900">
                              ₹{netPrice.toFixed(2)}
                            </span>
                            {hasDiscount && (
                              <span className="ml-2 font-sans text-[11px] text-slate-500">
                                <span className="line-through">
                                  ₹{med.price.toFixed(2)}
                                </span>{' '}
                                ·{' '}
                                <span className="text-[#0D7A6F] font-medium">
                                  {med.discountPercent}% off
                                </span>
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <p
                              className={`text-xs font-semibold tabular-nums ${stockInfo.textClass}`}
                            >
                              {stockInfo.label}
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                              {stockInfo.detail}
                            </p>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-8 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <p className="font-semibold text-slate-800 text-sm">
              {storeName}
            </p>
            <p className="mt-1">
              In-store counter purchase · Open daily 8:00 AM to 10:00 PM
            </p>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={onBackHome}
              className="hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer"
            >
              Back to Home
            </button>
            <button
              type="button"
              onClick={isAuthenticated ? onOpenAdmin : onOpenAuth}
              className="text-[#0D7A6F] font-medium hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
            >
              {isAuthenticated ? 'Staff Admin Panel' : 'Owner Login'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
