import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Receipt,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  CounterSale,
  MedicineCategory,
  PaymentMethod,
} from '../types/medicine';
import {
  CounterSaleModal,
  formatReceiptDateTime,
} from './CounterSaleModal';

interface SalesReportPageProps {
  counterSales: CounterSale[];
  categories: string[];
  storeName?: string;
  storePhone?: string;
  storeAddress?: string;
  onBackToStock: () => void;
}

type PeriodOption = '7d' | '30d' | '90d' | 'all' | 'custom';
type SortOption = 'newest' | 'highest_amount' | 'most_units';

const DAY_MS = 24 * 60 * 60 * 1000;

const CATEGORY_COLORS: Record<string, string> = {
  'Pain & Fever': '#0D7A6F',
  Antibiotics: '#0F766E',
  Vitamins: '#0284C7',
  'Allergy & Cold': '#2563EB',
  Digestive: '#D97706',
  'Chronic Care': '#475569',
  'First Aid': '#DC2626',
};

const FALLBACK_COLORS = ['#0D7A6F', '#0284C7', '#D97706', '#2563EB', '#475569'];

function getCategoryColor(cat: string, idx: number): string {
  return CATEGORY_COLORS[cat] ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
}

function escapeCsvCell(value: string | number): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (
    str.includes(',') ||
    str.includes('"') ||
    str.includes('\n') ||
    str.includes('\r')
  ) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const SalesReportPage: React.FC<SalesReportPageProps> = ({
  counterSales,
  categories,
  storeName = 'CareWell Medicals',
  storePhone,
  storeAddress,
  onBackToStock,
}) => {
  const [period, setPeriod] = useState<PeriodOption>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    'All' | MedicineCategory
  >('All');
  const [paymentFilter, setPaymentFilter] = useState<'All' | PaymentMethod>(
    'All'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<CounterSale | null>(null);
  const [exportSuccess, setExportSuccess] = useState('');

  // Quick 7d / 1m / 3m benchmark cards (independent of category filter so owner always sees overall store pulse)
  const timeframeBenchmarks = useMemo(() => {
    const now = Date.now();
    const calc = (days: number) => {
      const cutoff = now - days * DAY_MS;
      const list = counterSales.filter(
        (s) => new Date(s.soldAt).getTime() >= cutoff
      );
      return {
        revenue: list.reduce((sum, s) => sum + s.totalAmount, 0),
        units: list.reduce((sum, s) => sum + s.quantitySold, 0),
        count: list.length,
      };
    };
    return {
      d7: calc(7),
      d30: calc(30),
      d90: calc(90),
    };
  }, [counterSales]);

  // Filtered sales matching all active filters
  const filteredSales = useMemo(() => {
    const now = Date.now();
    const q = searchQuery.trim().toLowerCase();

    const matched = counterSales.filter((sale) => {
      const ts = new Date(sale.soldAt).getTime();

      if (period === '7d' && ts < now - 7 * DAY_MS) return false;
      if (period === '30d' && ts < now - 30 * DAY_MS) return false;
      if (period === '90d' && ts < now - 90 * DAY_MS) return false;
      if (period === 'custom') {
        if (customFrom) {
          const fromTs = new Date(customFrom).setHours(0, 0, 0, 0);
          if (ts < fromTs) return false;
        }
        if (customTo) {
          const toTs = new Date(customTo).setHours(23, 59, 59, 999);
          if (ts > toTs) return false;
        }
      }

      if (selectedCategory !== 'All' && sale.category !== selectedCategory) {
        return false;
      }

      const salePayment: PaymentMethod =
        sale.paymentMethod === 'UPI' || sale.paymentMethod === 'Card'
          ? sale.paymentMethod
          : 'Cash';

      if (paymentFilter !== 'All' && salePayment !== paymentFilter) {
        return false;
      }

      if (q) {
        const hit =
          (sale.medicineName || '').toLowerCase().includes(q) ||
          (sale.genericName || '').toLowerCase().includes(q) ||
          (sale.customerName || '').toLowerCase().includes(q) ||
          (sale.id || '').toLowerCase().includes(q) ||
          (sale.customerPhone && sale.customerPhone.toLowerCase().includes(q));
        if (!hit) return false;
      }

      return true;
    });

    return [...matched].sort((a, b) => {
      if (sortBy === 'highest_amount') return b.totalAmount - a.totalAmount;
      if (sortBy === 'most_units') return b.quantitySold - a.quantitySold;
      return new Date(b.soldAt).getTime() - new Date(a.soldAt).getTime();
    });
  }, [
    counterSales,
    period,
    customFrom,
    customTo,
    selectedCategory,
    paymentFilter,
    searchQuery,
    sortBy,
  ]);

  // KPI totals for currently filtered results
  const filteredSummary = useMemo(() => {
    const revenue = filteredSales.reduce((sum, s) => sum + s.totalAmount, 0);
    const units = filteredSales.reduce((sum, s) => sum + s.quantitySold, 0);
    const bills = filteredSales.length;
    const avgBill = bills > 0 ? revenue / bills : 0;
    return { revenue, units, bills, avgBill };
  }, [filteredSales]);

  // Category-wise breakdown visualization data
  const categoryBreakdown = useMemo(() => {
    const map = new Map<
      MedicineCategory,
      { category: MedicineCategory; revenue: number; units: number; bills: number }
    >();
    for (const cat of categories) {
      map.set(cat, { category: cat, revenue: 0, units: 0, bills: 0 });
    }
    for (const sale of filteredSales) {
      const cat = sale.category || 'Pain & Fever';
      const entry = map.get(cat) ?? {
        category: cat,
        revenue: 0,
        units: 0,
        bills: 0,
      };
      entry.revenue += sale.totalAmount;
      entry.units += sale.quantitySold;
      entry.bills += 1;
      map.set(cat, entry);
    }

    const list = Array.from(map.values())
      .filter((item) => item.bills > 0 || selectedCategory === 'All')
      .sort((a, b) => b.revenue - a.revenue);

    const maxRevenue = Math.max(1, ...list.map((i) => i.revenue));
    return { list, maxRevenue };
  }, [filteredSales, selectedCategory, categories]);

  // Payment mode breakdown
  const paymentBreakdown = useMemo(() => {
    const totals: Record<PaymentMethod, { amount: number; count: number }> = {
      Cash: { amount: 0, count: 0 },
      UPI: { amount: 0, count: 0 },
      Card: { amount: 0, count: 0 },
    };
    for (const sale of filteredSales) {
      const method: PaymentMethod =
        sale.paymentMethod === 'UPI' || sale.paymentMethod === 'Card'
          ? sale.paymentMethod
          : 'Cash';
      totals[method].amount += sale.totalAmount;
      totals[method].count += 1;
    }
    const grand = Math.max(
      1,
      totals.Cash.amount + totals.UPI.amount + totals.Card.amount
    );
    return { totals, grand };
  }, [filteredSales]);

  // Time-series SVG bar chart data
  const chartBuckets = useMemo(() => {
    const now = new Date();
    const bucketCount = period === '7d' ? 7 : period === '30d' ? 10 : 12;

    if (period === '7d') {
      // Exact 7 daily bars
      const days: {
        label: string;
        fullDate: string;
        revenue: number;
        units: number;
        bills: number;
        startMs: number;
        endMs: number;
      }[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getTime() - i * DAY_MS);
        const start = new Date(d).setHours(0, 0, 0, 0);
        const end = new Date(d).setHours(23, 59, 59, 999);
        days.push({
          label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
          fullDate: d.toLocaleDateString('en-IN', {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
          }),
          revenue: 0,
          units: 0,
          bills: 0,
          startMs: start,
          endMs: end,
        });
      }
      for (const sale of filteredSales) {
        const ts = new Date(sale.soldAt).getTime();
        const hit = days.find((b) => ts >= b.startMs && ts <= b.endMs);
        if (hit) {
          hit.revenue += sale.totalAmount;
          hit.units += sale.quantitySold;
          hit.bills += 1;
        }
      }
      const maxRev = Math.max(100, ...days.map((d) => d.revenue));
      return { buckets: days, maxRev };
    }

    // Group into even date buckets for 30d / 90d / all / custom
    const spanDays = period === '30d' ? 30 : 90;
    const minTs =
      period === 'custom' && customFrom
        ? new Date(customFrom).setHours(0, 0, 0, 0)
        : period === 'all' && filteredSales.length > 0
        ? Math.min(...filteredSales.map((s) => new Date(s.soldAt).getTime()))
        : now.getTime() - spanDays * DAY_MS;

    const maxTs =
      period === 'custom' && customTo
        ? new Date(customTo).setHours(23, 59, 59, 999)
        : now.getTime();

    const safeSpan = Math.max(DAY_MS, maxTs - minTs);
    const step = safeSpan / bucketCount;

    const buckets = Array.from({ length: bucketCount }, (_, idx) => {
      const startMs = minTs + idx * step;
      const endMs =
        idx === bucketCount - 1 ? maxTs + 1000 : minTs + (idx + 1) * step;
      const startDate = new Date(startMs);
      return {
        label: startDate.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
        }),
        fullDate: `${startDate.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
        })} – ${new Date(endMs - 1).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
        })}`,
        revenue: 0,
        units: 0,
        bills: 0,
        startMs,
        endMs,
      };
    });

    for (const sale of filteredSales) {
      const ts = new Date(sale.soldAt).getTime();
      const hit = buckets.find((b) => ts >= b.startMs && ts < b.endMs);
      if (hit) {
        hit.revenue += sale.totalAmount;
        hit.units += sale.quantitySold;
        hit.bills += 1;
      }
    }

    const maxRev = Math.max(100, ...buckets.map((b) => b.revenue));
    return { buckets, maxRev };
  }, [filteredSales, period, customFrom, customTo]);

  const hasActiveFilters =
    period !== '30d' ||
    selectedCategory !== 'All' ||
    paymentFilter !== 'All' ||
    searchQuery.trim() !== '' ||
    customFrom !== '' ||
    customTo !== '';

  const resetFilters = () => {
    setPeriod('30d');
    setCustomFrom('');
    setCustomTo('');
    setSelectedCategory('All');
    setPaymentFilter('All');
    setSearchQuery('');
    setSortBy('newest');
  };

  const handleExportExcelCsv = () => {
    if (filteredSales.length === 0) return;

    const headers = [
      'Receipt No',
      'Date',
      'Time',
      'Medicine Name',
      'Generic Salt',
      'Category',
      'Pack / Form',
      'Quantity Sold',
      'Unit Price (INR)',
      'Total Amount (INR)',
      'Customer Name',
      'Customer Phone',
      'Payment Mode',
      'Notes',
    ];

    const rows = filteredSales.map((sale) => {
      const dt = formatReceiptDateTime(sale.soldAt);
      return [
        `#${sale.id}`,
        dt.date,
        dt.time,
        sale.medicineName,
        sale.genericName,
        sale.category,
        sale.form,
        sale.quantitySold,
        sale.unitPrice.toFixed(2),
        sale.totalAmount.toFixed(2),
        sale.customerName,
        sale.customerPhone || 'N/A',
        sale.paymentMethod,
        sale.notes || 'N/A',
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    // Add a total summary footer row for Excel convenience
    const totalRow = [
      'TOTAL',
      '',
      '',
      `${filteredSales.length} Receipts`,
      '',
      selectedCategory,
      '',
      filteredSummary.units,
      '',
      filteredSummary.revenue.toFixed(2),
      '',
      '',
      paymentFilter,
      '',
    ]
      .map(escapeCsvCell)
      .join(',');

    // UTF-8 BOM ensures Microsoft Excel opens Hindi/Rupee/Unicode characters cleanly
    const csvContent =
      '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows, totalRow].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.setAttribute('download', `CareWell_Sales_Report_${dateStamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportSuccess(
      `Exported ${filteredSales.length} receipts to CareWell_Sales_Report_${dateStamp}.csv (ready for Excel).`
    );
  };

  return (
    <main className="py-10 lg:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Page Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-200">
          <div>
            <button
              type="button"
              onClick={onBackToStock}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0D7A6F] hover:underline underline-offset-4 mb-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Stock Inventory</span>
            </button>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Sales Analytics & Export Center
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {storeName} · Analyze 7-day, 1-month, and 3-month store sales by category, payment mode, and export directly for Microsoft Excel.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleExportExcelCsv}
              disabled={filteredSales.length === 0}
              className="px-4 py-2.5 text-sm font-medium text-white bg-[#0D7A6F] hover:bg-[#0A6259] rounded-lg transition-colors inline-flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export Excel (.csv)</span>
            </button>
          </div>
        </div>

        {exportSuccess && (
          <div className="px-4 py-3 bg-[#F0F9F7] border border-[#0D7A6F]/25 rounded-xl flex items-center justify-between text-xs text-[#0D7A6F]">
            <span>{exportSuccess}</span>
            <button
              type="button"
              onClick={() => setExportSuccess('')}
              aria-label="Dismiss export message"
              className="hover:text-[#0A6259] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 3-Window Comparison Strip (7 Days · 1 Month · 3 Months) */}
        <section
          aria-label="Store sales timeframe comparison"
          className="grid grid-cols-1 md:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y md:divide-y-0 md:divide-x divide-slate-200 overflow-hidden"
        >
          {(
            [
              { id: '7d', label: 'Last 7 Days', data: timeframeBenchmarks.d7 },
              {
                id: '30d',
                label: 'Last 1 Month (30 Days)',
                data: timeframeBenchmarks.d30,
              },
              {
                id: '90d',
                label: 'Last 3 Months (90 Days)',
                data: timeframeBenchmarks.d90,
              },
            ] as const
          ).map((item) => {
            const active = period === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPeriod(item.id)}
                className={`p-5 text-left transition-colors cursor-pointer ${
                  active ? 'bg-[#F0F9F7]/75' : 'hover:bg-slate-50/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500">
                    {item.label}
                  </span>
                  {active && (
                    <span className="text-xs font-semibold text-[#0D7A6F]">
                      Active Filter
                    </span>
                  )}
                </div>
                <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-1.5">
                  ₹{item.data.revenue.toFixed(2)}
                </p>
                <p className="text-xs text-slate-600 tabular-nums mt-1">
                  {item.data.units} units sold · {item.data.count} receipts
                </p>
              </button>
            );
          })}
        </section>

        {/* Comprehensive Filter Bar */}
        <section
          aria-label="Sales filters"
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-4">
              <label
                htmlFor="report-search"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Search Medicine, Customer or Receipt
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="report-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g. Dolo, Ramesh, CW-1084..."
                  className="w-full pl-9 pr-8 py-2 text-sm bg-[#F7F9FA] border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="report-category"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Medicine Category
              </label>
              <select
                id="report-category"
                value={selectedCategory}
                onChange={(e) =>
                  setSelectedCategory(e.target.value as 'All' | MedicineCategory)
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
              >
                <option value="All">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="report-payment"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Payment Mode
              </label>
              <select
                id="report-payment"
                value={paymentFilter}
                onChange={(e) =>
                  setPaymentFilter(e.target.value as 'All' | PaymentMethod)
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
              >
                <option value="All">All Modes</option>
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
              </select>
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="report-sort"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Sort Receipts By
              </label>
              <select
                id="report-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
              >
                <option value="newest">Newest Date First</option>
                <option value="highest_amount">Highest Amount (₹)</option>
                <option value="most_units">Most Units Sold</option>
              </select>
            </div>
          </div>

          {/* Timeframe Pills & Optional Custom Dates */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500 mr-1">
                Timeframe:
              </span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: '7d', label: '7 Days' },
                    { id: '30d', label: '1 Month' },
                    { id: '90d', label: '3 Months' },
                    { id: 'all', label: 'All Time' },
                    { id: 'custom', label: 'Custom Dates' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPeriod(t.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      period === t.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {period === 'custom' && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    aria-label="From date"
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-slate-800"
                  />
                  <span className="text-slate-400">to</span>
                  <input
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    aria-label="To date"
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-slate-800"
                  />
                </div>
              )}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-[#0D7A6F] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>
        </section>

        {/* Filtered KPI Strip */}
        <section
          aria-label="Filtered sales metrics"
          className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
        >
          <div className="p-5">
            <p className="text-xs text-slate-500">Filtered Revenue</p>
            <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-1">
              ₹{filteredSummary.revenue.toFixed(2)}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-500">Units Sold</p>
            <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-1">
              {filteredSummary.units}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-500">Matching Receipts</p>
            <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-1">
              {filteredSummary.bills}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-500">Average Bill Value</p>
            <p className="text-2xl font-bold font-mono text-[#0D7A6F] tabular-nums mt-1">
              ₹{filteredSummary.avgBill.toFixed(2)}
            </p>
          </div>
        </section>

        {/* Visualizations Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Revenue Trend Bar Chart (SVG) */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Sales Revenue Trend
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Hover any bar to inspect revenue, units, and bill count
                </p>
              </div>
              {hoveredBarIdx !== null && chartBuckets.buckets[hoveredBarIdx] && (
                <div className="text-right text-xs">
                  <p className="font-medium text-slate-700">
                    {chartBuckets.buckets[hoveredBarIdx].fullDate}
                  </p>
                  <p className="font-mono font-bold text-[#0D7A6F] tabular-nums">
                    ₹{chartBuckets.buckets[hoveredBarIdx].revenue.toFixed(2)} ·{' '}
                    {chartBuckets.buckets[hoveredBarIdx].units} units
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6">
              <svg
                viewBox="0 0 640 220"
                className="w-full h-56 overflow-visible"
                role="img"
                aria-label="Sales revenue bar chart"
              >
                {/* Horizontal gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = 180 - ratio * 150;
                  const val = Math.round(chartBuckets.maxRev * ratio);
                  return (
                    <g key={ratio}>
                      <line
                        x1={48}
                        y1={y}
                        x2={632}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeDasharray={ratio === 0 ? undefined : '3 3'}
                      />
                      <text
                        x={40}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono"
                      >
                        ₹{val}
                      </text>
                    </g>
                  );
                })}

                {/* Bars */}
                {chartBuckets.buckets.map((bucket, idx) => {
                  const count = chartBuckets.buckets.length;
                  const plotWidth = 576;
                  const slotW = plotWidth / count;
                  const barW = Math.min(36, slotW * 0.56);
                  const x = 52 + idx * slotW + (slotW - barW) / 2;
                  const barH = Math.max(
                    bucket.revenue > 0 ? 4 : 0,
                    (bucket.revenue / chartBuckets.maxRev) * 150
                  );
                  const y = 180 - barH;
                  const isHovered = hoveredBarIdx === idx;

                  return (
                    <g
                      key={bucket.label + idx}
                      onMouseEnter={() => setHoveredBarIdx(idx)}
                      onMouseLeave={() => setHoveredBarIdx(null)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={52 + idx * slotW}
                        y={20}
                        width={slotW}
                        height={170}
                        fill="transparent"
                      />
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={barH}
                        rx={4}
                        fill={isHovered ? '#0A6259' : '#0D7A6F'}
                        opacity={
                          hoveredBarIdx === null || isHovered ? 1 : 0.45
                        }
                      />
                      <text
                        x={x + barW / 2}
                        y={202}
                        textAnchor="middle"
                        className="fill-slate-500 text-[10px]"
                      >
                        {bucket.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </section>

          {/* Right: Category-wise & Payment Mode Visualizations */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  Category-Wise Sales
                </h2>
                {selectedCategory !== 'All' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('All')}
                    className="text-xs font-medium text-[#0D7A6F] hover:underline cursor-pointer"
                  >
                    Show all categories
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any category row to filter receipts by that category
              </p>

              <div className="mt-4 space-y-3">
                {categoryBreakdown.list.map((entry, idx) => {
                  const pct =
                    filteredSummary.revenue > 0
                      ? Math.round(
                          (entry.revenue / filteredSummary.revenue) * 100
                        )
                      : 0;
                  const widthPct =
                    entry.revenue > 0
                      ? Math.max(
                          4,
                          Math.round(
                            (entry.revenue / categoryBreakdown.maxRevenue) * 100
                          )
                        )
                      : 0;
                  const isActive = selectedCategory === entry.category;

                  return (
                    <button
                      key={entry.category}
                      type="button"
                      onClick={() =>
                        setSelectedCategory(isActive ? 'All' : entry.category)
                      }
                      className={`w-full text-left p-2 rounded-lg transition-colors cursor-pointer ${
                        isActive ? 'bg-[#F0F9F7]' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-medium text-slate-900">
                          {entry.category}
                        </span>
                        <span className="text-slate-600 tabular-nums">
                          {entry.units} units ·{' '}
                          <span className="font-mono font-semibold text-slate-900">
                            ₹{entry.revenue.toFixed(0)}
                          </span>{' '}
                          <span className="text-slate-400">({pct}%)</span>
                        </span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${widthPct}%`,
                            backgroundColor: getCategoryColor(
                              entry.category,
                              idx
                            ),
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Payment Mode Stacked Proportion Bar */}
            <div className="pt-5 border-t border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Payment Mode Split
              </h3>
              <div className="mt-3 h-2.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
                {(
                  [
                    { key: 'Cash', color: '#0D7A6F' },
                    { key: 'UPI', color: '#0284C7' },
                    { key: 'Card', color: '#475569' },
                  ] as const
                ).map((item) => {
                  const pct =
                    (paymentBreakdown.totals[item.key].amount /
                      paymentBreakdown.grand) *
                    100;
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={item.key}
                      style={{ width: `${pct}%`, backgroundColor: item.color }}
                      title={`${item.key}: ₹${paymentBreakdown.totals[
                        item.key
                      ].amount.toFixed(2)}`}
                    />
                  );
                })}
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                {(['Cash', 'UPI', 'Card'] as const).map((method) => (
                  <div
                    key={method}
                    className="border border-slate-200 rounded-lg px-3 py-2"
                  >
                    <p className="text-slate-500">{method}</p>
                    <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                      ₹{paymentBreakdown.totals[method].amount.toFixed(0)}
                    </p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {paymentBreakdown.totals[method].count} bills
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Filtered Receipts Table */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Filtered Counter Sales & Receipts
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Showing {filteredSales.length} matching records · Click Export Excel (.csv) above to download this table
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
              Total: ₹{filteredSummary.revenue.toFixed(2)}
            </span>
          </div>

          {filteredSales.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-semibold text-slate-900">
                No sales match the current filters
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Try expanding your timeframe or resetting the category/payment filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-4 py-2 bg-[#0D7A6F] hover:bg-[#0A6259] text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Receipt No</th>
                    <th className="py-3 px-4">Date & Time</th>
                    <th className="py-3 px-4">Medicine & Category</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Qty</th>
                    <th className="py-3 px-4">Total</th>
                    <th className="py-3 px-5 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredSales.map((sale) => {
                    const dt = formatReceiptDateTime(sale.soldAt);
                    return (
                      <tr
                        key={sale.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 px-5 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                          #{sale.id}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {dt.date} · {dt.time}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-slate-900">
                            {sale.medicineName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {sale.category} · {sale.form} · {sale.paymentMethod}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-700">
                          <p className="font-medium text-slate-900">
                            {sale.customerName}
                          </p>
                          {sale.customerPhone && (
                            <p className="text-slate-500 tabular-nums">
                              {sale.customerPhone}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {sale.quantitySold}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          ₹{sale.totalAmount.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setActiveReceipt(sale)}
                            className="px-3 py-1.5 text-xs font-medium text-[#0D7A6F] border border-[#0D7A6F]/30 hover:bg-[#F0F9F7] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>View Receipt</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <CounterSaleModal
        sellingMedicine={null}
        activeReceipt={activeReceipt}
        storeName={storeName}
        storePhone={storePhone}
        storeAddress={storeAddress}
        onClose={() => setActiveReceipt(null)}
        onConfirmSale={() => null}
      />
    </main>
  );
};
