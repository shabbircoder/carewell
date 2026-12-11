import React, { useEffect, useState } from 'react';
import { X, Printer, CheckCircle2, Minus, Plus } from 'lucide-react';
import {
  CounterSale,
  CounterSaleInput,
  Medicine,
  PaymentMethod,
  getSellingPrice,
} from '../types/medicine';

interface CounterSaleModalProps {
  /** When sellingMedicine is provided and activeReceipt is null, shows the sale entry form. */
  sellingMedicine: Medicine | null;
  /** When activeReceipt is provided, shows the official printable receipt. */
  activeReceipt: CounterSale | null;
  storeName?: string;
  storePhone?: string;
  storeAddress?: string;
  onClose: () => void;
  onConfirmSale: (
    input: CounterSaleInput
  ) => Promise<CounterSale | null> | CounterSale | null;
}

const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'UPI', 'Card'];

export function formatReceiptDateTime(isoString: string) {
  const date = new Date(isoString);
  return {
    date: date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    time: date.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }),
  };
}

export const CounterSaleModal: React.FC<CounterSaleModalProps> = ({
  sellingMedicine,
  activeReceipt,
  storeName = 'CareWell Medicals',
  storePhone,
  storeAddress,
  onClose,
  onConfirmSale,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [discountInput, setDiscountInput] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (sellingMedicine) {
      setQuantity(1);
      setDiscountInput(
        sellingMedicine.discountPercent && sellingMedicine.discountPercent > 0
          ? String(sellingMedicine.discountPercent)
          : ''
      );
      setCustomerName('');
      setCustomerPhone('');
      setPaymentMethod('Cash');
      setNotes('');
      setError('');
      setSubmitting(false);
    }
  }, [sellingMedicine]);

  if (!sellingMedicine && !activeReceipt) return null;

  const trimmedDiscount = discountInput.trim();
  const parsedDiscount =
    trimmedDiscount === '' ? 0 : Number(trimmedDiscount);
  const validDiscount =
    Number.isFinite(parsedDiscount) && parsedDiscount >= 0 && parsedDiscount <= 99
      ? parsedDiscount
      : 0;
  const effectiveUnitPrice = sellingMedicine
    ? getSellingPrice(sellingMedicine.price, validDiscount)
    : 0;
  const effectiveTotal = Number((effectiveUnitPrice * quantity).toFixed(2));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sellingMedicine) return;
    if (quantity <= 0 || quantity > sellingMedicine.stock) {
      setError(
        `Please enter a quantity between 1 and ${sellingMedicine.stock}.`
      );
      return;
    }
    if (
      trimmedDiscount !== '' &&
      (!Number.isFinite(parsedDiscount) ||
        parsedDiscount < 0 ||
        parsedDiscount > 99)
    ) {
      setError('Discount must be between 0% and 99%.');
      return;
    }
    setError('');
    setSubmitting(true);
    const created = await onConfirmSale({
      medicineId: sellingMedicine.id,
      quantitySold: quantity,
      discountPercent: parsedDiscount,
      customerName,
      customerPhone,
      paymentMethod,
      notes,
    });
    setSubmitting(false);
    if (!created) {
      setError('Could not complete sale. Please verify stock and try again.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={activeReceipt ? 'Counter Sale Receipt' : 'Record Counter Sale'}
    >
      {activeReceipt ? (
        <div
          id="printable-receipt"
          className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
        >
          {/* Receipt Banner (hidden when printing) */}
          <div className="no-print px-6 py-4 bg-[#F0F9F7] border-b border-[#0D7A6F]/20 flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#0D7A6F]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold">
                Sale Recorded & Stock Updated
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="p-1 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Printable Store Receipt Body */}
          <div className="p-6 space-y-5 text-sm">
            <div className="text-center border-b border-dashed border-slate-300 pb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {storeName}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {storeAddress || 'Counter Cash Memo · Walk-in Pharmacy Sale'}
              </p>
              {storePhone && (
                <p className="text-xs text-slate-500 tabular-nums">
                  Phone: {storePhone} · Counter Cash Memo
                </p>
              )}
            </div>

            {/* Receipt Meta: Receipt #, Date, Time, Payment */}
            {(() => {
              const dt = formatReceiptDateTime(activeReceipt.soldAt);
              return (
                <div className="grid grid-cols-2 gap-y-2 text-xs border-b border-slate-200 pb-4">
                  <div>
                    <span className="text-slate-500">Receipt No</span>
                    <p className="font-mono font-semibold text-slate-900 mt-0.5">
                      #{activeReceipt.id}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500">Date & Time</span>
                    <p className="font-medium text-slate-900 tabular-nums mt-0.5">
                      {dt.date} · {dt.time}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Customer</span>
                    <p className="font-medium text-slate-900 mt-0.5">
                      {activeReceipt.customerName}
                      {activeReceipt.customerPhone
                        ? ` (${activeReceipt.customerPhone})`
                        : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500">Payment Mode</span>
                    <p className="font-medium text-slate-900 mt-0.5">
                      {activeReceipt.paymentMethod}
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* Itemized Medicine Table */}
            <div>
              <div className="grid grid-cols-12 text-xs font-medium text-slate-500 pb-2 border-b border-slate-200">
                <span className="col-span-6">Medicine</span>
                <span className="col-span-2 text-center">Qty</span>
                <span className="col-span-2 text-right">Rate</span>
                <span className="col-span-2 text-right">Amount</span>
              </div>
              <div className="py-3 grid grid-cols-12 items-start text-xs border-b border-slate-200">
                <div className="col-span-6 pr-2">
                  <p className="font-semibold text-slate-900 text-sm">
                    {activeReceipt.medicineName}
                  </p>
                  <p className="text-slate-500 mt-0.5">
                    {activeReceipt.genericName} · {activeReceipt.form}
                    {activeReceipt.discountPercent &&
                    activeReceipt.discountPercent > 0
                      ? ` · MRP ₹${(
                          activeReceipt.mrpPrice ?? activeReceipt.unitPrice
                        ).toFixed(2)} (${activeReceipt.discountPercent}% off)`
                      : ''}
                  </p>
                </div>
                <span className="col-span-2 text-center font-mono font-medium text-slate-900 tabular-nums pt-0.5">
                  {activeReceipt.quantitySold}
                </span>
                <span className="col-span-2 text-right font-mono text-slate-700 tabular-nums pt-0.5">
                  ₹{activeReceipt.unitPrice.toFixed(2)}
                </span>
                <span className="col-span-2 text-right font-mono font-semibold text-slate-900 tabular-nums pt-0.5">
                  ₹{activeReceipt.totalAmount.toFixed(2)}
                </span>
              </div>
            </div>

            {activeReceipt.notes && (
              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                <span className="font-medium text-slate-800">Note / Rx: </span>
                {activeReceipt.notes}
              </div>
            )}

            {/* Total */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-sm font-semibold text-slate-700">
                Total Paid at Counter
              </span>
              <span className="text-xl font-bold font-mono text-slate-900 tabular-nums">
                ₹{activeReceipt.totalAmount.toFixed(2)}
              </span>
            </div>

            <p className="text-center text-xs text-slate-400 pt-2 border-t border-dashed border-slate-300">
              Thank you for visiting {storeName}. Get well soon.
            </p>
          </div>

          {/* Receipt Footer Actions (hidden when printing) */}
          <div className="no-print px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-slate-400 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Receipt</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0D7A6F] hover:bg-[#0A6259] rounded-lg cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      ) : sellingMedicine ? (
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden my-auto max-h-[92vh] overflow-y-auto">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Counter Sale & Receipt
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Deduct sold stock and generate a dated store receipt
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sale modal"
              className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* Selected Medicine Summary */}
            <div className="p-3.5 bg-[#F7F9FA] border border-slate-200 rounded-lg flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {sellingMedicine.name}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {sellingMedicine.form}
                  {sellingMedicine.shelfRow ? ` · ${sellingMedicine.shelfRow}` : ''}{' '}
                  · ₹{effectiveUnitPrice.toFixed(2)} per unit
                  {validDiscount > 0
                    ? ` (MRP ₹${sellingMedicine.price.toFixed(2)}, ${validDiscount}% off)`
                    : ''}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs text-slate-500">In Stock</p>
                <p className="font-mono text-sm font-bold text-[#15803D] tabular-nums">
                  {sellingMedicine.stock}
                </p>
              </div>
            </div>

            {/* Quantity Stepper & Live Total */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Quantity Sold *
              </label>
              <div className="flex items-center justify-between gap-4">
                <div className="inline-flex items-center border border-slate-300 rounded-lg bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    aria-label="Decrease quantity"
                    className="p-2 text-slate-600 hover:text-slate-900 disabled:opacity-35 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={sellingMedicine.stock}
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(Math.max(1, Math.floor(Number(e.target.value) || 1)))
                    }
                    className="w-16 text-center font-mono text-sm font-semibold text-slate-900 tabular-nums py-1.5 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((q) => Math.min(sellingMedicine.stock, q + 1))
                    }
                    disabled={quantity >= sellingMedicine.stock}
                    aria-label="Increase quantity"
                    className="p-2 text-slate-600 hover:text-slate-900 disabled:opacity-35 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="text-right text-xs">
                  <p className="text-slate-500">
                    Remaining after sale:{' '}
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {Math.max(0, sellingMedicine.stock - quantity)}
                    </span>
                  </p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                    Total: ₹{effectiveTotal.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>

            {/* Optional Invoice Discount */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="sale-discount"
                  className="block text-xs font-medium text-slate-700"
                >
                  Invoice Discount %{' '}
                  <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                {validDiscount > 0 && (
                  <span className="text-[11px] font-medium text-[#0D7A6F] tabular-nums">
                    Saving ₹
                    {(
                      Math.max(0, sellingMedicine.price - effectiveUnitPrice) *
                      quantity
                    ).toFixed(2)}
                  </span>
                )}
              </div>
              <input
                id="sale-discount"
                type="number"
                min={0}
                max={99}
                step="0.5"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                placeholder="e.g. 5 or 10 (leave blank for 0%)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
              />
            </div>

            {/* Customer Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="sale-customer-name"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Customer Name
                </label>
                <input
                  id="sale-customer-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Walk-in Customer"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                />
              </div>
              <div>
                <label
                  htmlFor="sale-customer-phone"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Phone (Optional)
                </label>
                <input
                  id="sale-customer-phone"
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                />
              </div>
            </div>

            {/* Payment Method */}
            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1.5">
                Payment Mode
              </span>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_METHODS.map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      paymentMethod === method
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="sale-notes"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Doctor / Rx / Batch Note (Optional)
              </label>
              <input
                id="sale-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Prescribed by Dr. Mehta / 1 tab twice daily"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
              />
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2.5 bg-[#0D7A6F] hover:bg-[#0A6259] disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Recording Sale...'
                  : 'Complete Sale & Generate Receipt'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};
