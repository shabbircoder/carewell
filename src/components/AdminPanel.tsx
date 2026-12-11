import React, { useMemo, useState } from 'react';
import {
  Plus,
  Minus,
  Search,
  Trash2,
  X,
  BarChart3,
  LogOut,
  User,
} from 'lucide-react';
import {
  CounterSale,
  CounterSaleInput,
  Medicine,
  MedicineCategory,
  NewMedicineInput,
  PRODUCT_FORM_PRESETS,
  StoreOwnerAccount,
  formatProductForm,
  getSellingPrice,
} from '../types/medicine';
import { CounterSaleModal } from './CounterSaleModal';

interface AdminPanelProps {
  activeStore: StoreOwnerAccount;
  medicines: Medicine[];
  categories: string[];
  onAddCategory: (name: string) => Promise<string>;
  onAddMedicine: (input: NewMedicineInput) => Promise<Medicine>;
  onUpdateStock: (id: string, stock: number) => Promise<void> | void;
  onAdjustStock: (id: string, delta: number) => Promise<void> | void;
  onDeleteMedicine: (id: string) => Promise<void> | void;
  onRecordCounterSale: (input: CounterSaleInput) => Promise<CounterSale | null>;
  onOpenReports: () => void;
  onOpenAccount: () => void;
  onLogout: () => Promise<void>;
}

type StockFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  activeStore,
  medicines,
  categories,
  onAddCategory,
  onAddMedicine,
  onUpdateStock,
  onAdjustStock,
  onDeleteMedicine,
  onRecordCounterSale,
  onOpenReports,
  onOpenAccount,
  onLogout,
}) => {
  // Add medicine form state
  const [name, setName] = useState('');
  const [genericName, setGenericName] = useState('');
  const [category, setCategory] = useState<MedicineCategory>(
    categories[0] || 'Pain & Fever'
  );
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [formPreset, setFormPreset] = useState<string>(
    PRODUCT_FORM_PRESETS[0].label
  );
  const [form, setForm] = useState(PRODUCT_FORM_PRESETS[0].defaultPack);
  const [sizeTouched, setSizeTouched] = useState(false);
  const [shelfRow, setShelfRow] = useState('');
  const [stock, setStock] = useState('25');
  const [price, setPrice] = useState('45');
  const [discountPercent, setDiscountPercent] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [requiresPrescription, setRequiresPrescription] = useState(false);
  const [formError, setFormError] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Table filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Counter sale & receipt modal state
  const [sellingMedicine, setSellingMedicine] = useState<Medicine | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<CounterSale | null>(null);

  const metrics = useMemo(() => {
    const totalItems = medicines.length;
    const totalUnits = medicines.reduce((sum, m) => sum + m.stock, 0);
    const lowStockCount = medicines.filter(
      (m) => m.stock > 0 && m.stock <= 10
    ).length;
    const outOfStockCount = medicines.filter((m) => m.stock <= 0).length;
    return { totalItems, totalUnits, lowStockCount, outOfStockCount };
  }, [medicines]);

  const filteredMedicines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return medicines.filter((med) => {
      if (stockFilter === 'in_stock' && med.stock <= 10) return false;
      if (stockFilter === 'low_stock' && (med.stock <= 0 || med.stock > 10))
        return false;
      if (stockFilter === 'out_of_stock' && med.stock > 0) return false;

      if (!q) return true;
      return (
        med.name.toLowerCase().includes(q) ||
        med.genericName.toLowerCase().includes(q) ||
        med.category.toLowerCase().includes(q) ||
        (med.shelfRow ? med.shelfRow.toLowerCase().includes(q) : false)
      );
    });
  }, [medicines, searchQuery, stockFilter]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const parsedStock = Number(stock);
    const parsedPrice = Number(price);
    const trimmedDiscount = discountPercent.trim();
    const trimmedCost = costPrice.trim();
    const parsedDiscount =
      trimmedDiscount !== '' ? Number(trimmedDiscount) : undefined;
    const parsedCost = trimmedCost !== '' ? Number(trimmedCost) : undefined;

    if (!trimmedName) {
      setFormError('Please enter a medicine name.');
      return;
    }
    if (Number.isNaN(parsedStock) || parsedStock < 0) {
      setFormError('Stock quantity must be 0 or higher.');
      return;
    }
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setFormError('MRP / Price must be 0 or higher.');
      return;
    }
    if (
      parsedDiscount !== undefined &&
      (Number.isNaN(parsedDiscount) || parsedDiscount < 0 || parsedDiscount > 99)
    ) {
      setFormError('Discount must be between 0% and 99%.');
      return;
    }
    if (
      parsedCost !== undefined &&
      (Number.isNaN(parsedCost) || parsedCost < 0)
    ) {
      setFormError('Cost price must be 0 or higher.');
      return;
    }

    setFormError('');
    setIsSubmitting(true);

    try {
      let resolvedCategory = category;
      if (isAddingCategory) {
        const trimmedCat = newCategoryName.trim();
        if (!trimmedCat) {
          setFormError(
            'Please enter a new category name or select an existing one.'
          );
          setIsSubmitting(false);
          return;
        }
        resolvedCategory = (await onAddCategory(trimmedCat)) || trimmedCat;
        setCategory(resolvedCategory);
        setIsAddingCategory(false);
        setNewCategoryName('');
      }

      const created = await onAddMedicine({
        name: trimmedName,
        genericName,
        category: resolvedCategory,
        form: formatProductForm(formPreset, form),
        shelfRow: shelfRow.trim() || undefined,
        stock: parsedStock,
        price: parsedPrice,
        costPrice: parsedCost,
        discountPercent: parsedDiscount,
        requiresPrescription,
      });

      setFeedbackMessage(
        `Added "${created.name}" (${created.stock} units · ${created.form}${
          created.shelfRow ? ` · ${created.shelfRow}` : ''
        }) to live store inventory.`
      );
      setName('');
      setGenericName('');
      setFormPreset(PRODUCT_FORM_PRESETS[0].label);
      setForm(PRODUCT_FORM_PRESETS[0].defaultPack);
      setSizeTouched(false);
      setShelfRow('');
      setStock('25');
      setPrice('45');
      setDiscountPercent('');
      setCostPrice('');
      setRequiresPrescription(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save medicine.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveNewCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setFormError('Please enter a category name.');
      return;
    }
    setFormError('');
    try {
      const saved = await onAddCategory(trimmed);
      setCategory(saved);
      setNewCategoryName('');
      setIsAddingCategory(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save category.'
      );
    }
  };

  const getStatusLabel = (qty: number) => {
    if (qty <= 0) {
      return { text: 'Out of Stock', className: 'text-[#B91C1C] font-medium' };
    }
    if (qty <= 10) {
      return { text: 'Low Stock', className: 'text-[#B45309] font-medium' };
    }
    return { text: 'In Stock', className: 'text-[#15803D] font-medium' };
  };

  const handleConfirmSale = async (input: CounterSaleInput) => {
    const sale = await onRecordCounterSale(input);
    if (sale) {
      setSellingMedicine(null);
      setActiveReceipt(sale);
    }
    return sale;
  };

  return (
    <main className="py-10 lg:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header & Quick Link to Sales Reports */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium text-[#0D7A6F]">
              {activeStore.storeName} · Owner: {activeStore.ownerName}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
              Medicine Stock Management
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {activeStore.email}
              {activeStore.mobile ? ` · ${activeStore.mobile}` : ''}
              {activeStore.address ? ` · ${activeStore.address}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenReports}
              className="px-4 py-2 text-xs font-medium text-[#0D7A6F] bg-[#F0F9F7] border border-[#0D7A6F]/30 hover:bg-[#E1F3EF] rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Sales & Reports Page</span>
            </button>

            <button
              type="button"
              onClick={onOpenAccount}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-slate-400 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <User className="w-3.5 h-3.5" />
              <span>Store Profile</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-red-300 hover:text-red-700 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Flat 4-Cell Summary Strip */}
        <section
          aria-label="Inventory overview"
          className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
        >
          <div className="p-5">
            <p className="text-xs text-slate-500">Tracked Medicines</p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {metrics.totalItems}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-500">Total Units in Stock</p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {metrics.totalUnits}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-500">Low Stock (1–10 units)</p>
            <p className="text-2xl font-bold text-[#B45309] tabular-nums mt-1">
              {metrics.lowStockCount}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-500">Out of Stock</p>
            <p className="text-2xl font-bold text-[#B91C1C] tabular-nums mt-1">
              {metrics.outOfStockCount}
            </p>
          </div>
        </section>

        {/* Main Workspace: Add Medicine + Stock Table */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Quick Add Medicine Form */}
          <section
            id="admin-add"
            className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6"
          >
            <h2 className="text-lg font-semibold text-slate-900">
              Add New Medicine
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Enter medicine name and stock count to publish it to the storefront.
            </p>

            {feedbackMessage && (
              <div className="mt-4 p-3 bg-[#F0F9F7] border border-[#0D7A6F]/25 rounded-lg flex items-start justify-between gap-2 text-xs text-[#0D7A6F]">
                <span>{feedbackMessage}</span>
                <button
                  type="button"
                  onClick={() => setFeedbackMessage('')}
                  aria-label="Dismiss notification"
                  className="text-[#0D7A6F] hover:text-[#0A6259] shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <form onSubmit={handleAddSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="med-name"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Medicine Name *
                </label>
                <input
                  id="med-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Crocin Advance 500mg"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                />
              </div>

              <div>
                <label
                  htmlFor="med-generic"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Generic / Composition
                </label>
                <input
                  id="med-generic"
                  type="text"
                  value={genericName}
                  onChange={(e) => setGenericName(e.target.value)}
                  placeholder="e.g. Paracetamol IP 500mg"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="med-stock"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Stock Quantity *
                  </label>
                  <input
                    id="med-stock"
                    type="number"
                    min={0}
                    required
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                  />
                </div>
                <div>
                  <label
                    htmlFor="med-price"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    MRP / Price (₹) *
                  </label>
                  <input
                    id="med-price"
                    type="number"
                    min={0}
                    step="0.5"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="med-discount"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Discount % <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    id="med-discount"
                    type="number"
                    min={0}
                    max={99}
                    step="0.5"
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(e.target.value)}
                    placeholder="e.g. 10"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                  />
                </div>
                <div>
                  <label
                    htmlFor="med-cost-price"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Cost Price ₹ <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    id="med-cost-price"
                    type="number"
                    min={0}
                    step="0.5"
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    placeholder="Purchase rate"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                  />
                </div>
              </div>

              {(discountPercent.trim() !== '' || costPrice.trim() !== '') &&
                !Number.isNaN(Number(price)) &&
                Number(price) > 0 && (() => {
                  const netSelling = getSellingPrice(
                    Number(price),
                    discountPercent.trim() !== '' ? Number(discountPercent) : 0
                  );
                  const parsedCost =
                    costPrice.trim() !== '' ? Number(costPrice) : null;
                  const margin =
                    parsedCost !== null && !Number.isNaN(parsedCost)
                      ? netSelling - parsedCost
                      : null;

                  return (
                    <p className="text-[11px] text-slate-600 tabular-nums">
                      Net Selling:{' '}
                      <span className="font-semibold text-slate-900">
                        ₹{netSelling.toFixed(2)}
                      </span>
                      {margin !== null && (
                        <>
                          {' · '}Est. Margin:{' '}
                          <span
                            className={`font-semibold ${
                              margin >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {margin >= 0 ? '+' : ''}₹{margin.toFixed(2)}/unit
                          </span>
                        </>
                      )}
                    </p>
                  );
                })()}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="med-category"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Category
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingCategory((prev) => !prev);
                      setNewCategoryName('');
                      setFormError('');
                    }}
                    className="text-xs font-medium text-[#0D7A6F] hover:underline cursor-pointer"
                  >
                    {isAddingCategory ? 'Select existing' : '+ New category'}
                  </button>
                </div>

                {isAddingCategory ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      id="med-new-category"
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveNewCategory();
                        }
                      }}
                      placeholder="e.g. Skin Care"
                      className="w-full min-w-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                    />
                    <button
                      type="button"
                      onClick={handleSaveNewCategory}
                      className="px-2.5 py-2 text-xs font-medium bg-[#0D7A6F] hover:bg-[#0A6259] text-white rounded-lg shrink-0 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                ) : (
                  <select
                    id="med-category"
                    value={category}
                    onChange={(e) => {
                      if (e.target.value === '__new__') {
                        setIsAddingCategory(true);
                        setNewCategoryName('');
                      } else {
                        setCategory(e.target.value);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="__new__">+ Add New Category...</option>
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="med-form-preset"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Product Form
                  </label>
                  <select
                    id="med-form-preset"
                    value={formPreset}
                    onChange={(e) => {
                      const selectedLabel = e.target.value;
                      setFormPreset(selectedLabel);
                      const matched = PRODUCT_FORM_PRESETS.find(
                        (p) => p.label === selectedLabel
                      );
                      if (matched && (!sizeTouched || !form.trim())) {
                        setForm(matched.defaultPack);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                  >
                    {PRODUCT_FORM_PRESETS.map((preset) => (
                      <option key={preset.label} value={preset.label}>
                        {preset.label}
                      </option>
                    ))}
                    <option value="Custom">Custom Pack / Form</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="med-form"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Pack / Size
                  </label>
                  <input
                    id="med-form"
                    type="text"
                    value={form}
                    onChange={(e) => {
                      setForm(e.target.value);
                      setSizeTouched(true);
                    }}
                    placeholder="e.g. 200ml, 500ml, 3000ml, 30g, 15 Tablets"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Saved as: <span className="font-medium text-slate-700">{formatProductForm(formPreset, form)}</span>
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="med-shelf-row"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Row / Shelf Location{' '}
                  <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  id="med-shelf-row"
                  type="text"
                  value={shelfRow}
                  onChange={(e) => setShelfRow(e.target.value)}
                  placeholder="e.g. Row A-3, Rack 2, Fridge Shelf"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={requiresPrescription}
                  onChange={(e) => setRequiresPrescription(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0D7A6F] focus:ring-[#0D7A6F]"
                />
                <span>Prescription (Rx) required at counter</span>
              </label>

              {formError && <p className="text-xs text-red-600">{formError}</p>}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 px-4 bg-[#0D7A6F] hover:bg-[#0A6259] disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isSubmitting ? 'Saving...' : 'Add Medicine to Stock'}</span>
              </button>
            </form>
          </section>

          {/* Right: Live Medicine Stock Table */}
          <section
            id="admin-inventory"
            className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-sm">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by medicine, salt, or row..."
                  aria-label="Search inventory"
                  className="w-full pl-9 pr-8 py-2 text-sm bg-[#F7F9FA] border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear inventory search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'in_stock', label: 'In Stock' },
                    { id: 'low_stock', label: 'Low Stock' },
                    { id: 'out_of_stock', label: 'Out' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStockFilter(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      stockFilter === tab.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {medicines.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-semibold text-slate-900">
                  Your store inventory is empty
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Use the Add New Medicine form on the left to add your tablets, syrups, tubes, or lotions along with their shelf row location.
                </p>
              </div>
            ) : filteredMedicines.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-semibold text-slate-900">
                  No inventory items match this view
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Try clearing your filter or add a new medicine using the form.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-3 px-5">Medicine</th>
                      <th className="py-3 px-4">Row / Shelf</th>
                      <th className="py-3 px-4">Price</th>
                      <th className="py-3 px-4">Stock Qty</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredMedicines.map((med) => {
                      const status = getStatusLabel(med.stock);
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
                              {med.category} · {med.form}
                              {med.requiresPrescription ? ' · Rx' : ''}
                            </p>
                          </td>

                          <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                            {med.shelfRow ? (
                              <span className="font-mono font-medium text-slate-800">
                                {med.shelfRow}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            {(() => {
                              const hasDiscount =
                                typeof med.discountPercent === 'number' &&
                                med.discountPercent > 0;
                              const sellingPrice = getSellingPrice(
                                med.price,
                                med.discountPercent
                              );
                              return (
                                <div>
                                  <span className="font-semibold text-slate-900">
                                    ₹{sellingPrice.toFixed(2)}
                                  </span>
                                  {hasDiscount && (
                                    <p className="font-sans text-[11px] text-slate-500 mt-0.5">
                                      <span className="line-through">
                                        ₹{med.price.toFixed(2)}
                                      </span>{' '}
                                      ·{' '}
                                      <span className="text-[#15803D] font-medium">
                                        {med.discountPercent}% off
                                      </span>
                                    </p>
                                  )}
                                  {med.costPrice !== undefined && (
                                    <p className="font-sans text-[11px] text-slate-500 mt-0.5">
                                      Cost ₹{med.costPrice.toFixed(2)}
                                    </p>
                                  )}
                                </div>
                              );
                            })()}
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="inline-flex items-center border border-slate-200 rounded-lg bg-white">
                              <button
                                type="button"
                                onClick={() => onAdjustStock(med.id, -1)}
                                disabled={med.stock <= 0}
                                aria-label={`Decrease stock for ${med.name}`}
                                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="number"
                                min={0}
                                value={med.stock}
                                onChange={(e) => {
                                  const val = Number(e.target.value);
                                  if (!Number.isNaN(val)) {
                                    onUpdateStock(med.id, val);
                                  }
                                }}
                                aria-label={`Stock quantity for ${med.name}`}
                                className="w-14 text-center font-mono text-xs font-semibold text-slate-900 tabular-nums py-1 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => onAdjustStock(med.id, 1)}
                                aria-label={`Increase stock for ${med.name}`}
                                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                            <span className={status.className}>
                              {status.text}
                            </span>
                          </td>

                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            {confirmDeleteId === med.id ? (
                              <div className="inline-flex items-center gap-2 text-xs">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteMedicine(med.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="text-red-600 font-semibold hover:underline cursor-pointer"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-slate-500 hover:text-slate-800 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  disabled={med.stock <= 0}
                                  onClick={() => {
                                    setActiveReceipt(null);
                                    setSellingMedicine(med);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#0D7A6F] hover:bg-[#0A6259] rounded-lg disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer"
                                >
                                  Sell
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(med.id)}
                                  aria-label={`Delete ${med.name}`}
                                  className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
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
      </div>

      <CounterSaleModal
        sellingMedicine={sellingMedicine}
        activeReceipt={activeReceipt}
        storeName={activeStore.storeName}
        storePhone={activeStore.mobile}
        storeAddress={activeStore.address}
        onClose={() => {
          setSellingMedicine(null);
          setActiveReceipt(null);
        }}
        onConfirmSale={handleConfirmSale}
      />
    </main>
  );
};
