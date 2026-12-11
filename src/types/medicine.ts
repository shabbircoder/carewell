export type MedicineCategory = string;

export const MEDICINE_CATEGORIES: string[] = [
  'Pain & Fever',
  'Antibiotics',
  'Vitamins',
  'Allergy & Cold',
  'Digestive',
  'Chronic Care',
  'First Aid',
];

export const PRODUCT_FORM_PRESETS: { label: string; defaultPack: string }[] = [
  { label: 'Tablet / Strip', defaultPack: '10 Tablets' },
  { label: 'Capsule / Strip', defaultPack: '10 Capsules' },
  { label: 'Syrup (Bottle)', defaultPack: '100ml' },
  { label: 'Tube (Cream / Gel)', defaultPack: '15g' },
  { label: 'Lotion (Bottle)', defaultPack: '100ml' },
  { label: 'Drops (Eye / Ear)', defaultPack: '10ml' },
  { label: 'Injection / Vial', defaultPack: '1 Vial' },
  { label: 'Sachet / Powder', defaultPack: '1 Sachet' },
  { label: 'First Aid / Kit', defaultPack: '1 Pack' },
];

export function formatProductForm(
  formPreset: string,
  packSize: string
): string {
  const size = packSize.trim();
  if (!formPreset || formPreset === 'Custom') {
    return size || '1 Unit';
  }
  if (!size) {
    return formPreset;
  }
  const keyword = formPreset.split(/[\s/(]/)[0].toLowerCase();
  if (size.toLowerCase().includes(keyword)) {
    return size;
  }
  return `${formPreset} · ${size}`;
}

export function getSellingPrice(
  mrpPrice: number,
  discountPercent?: number
): number {
  const disc = Math.min(99, Math.max(0, Number(discountPercent) || 0));
  return Number((mrpPrice * (1 - disc / 100)).toFixed(2));
}

export interface Medicine {
  id: string;
  name: string;
  genericName: string;
  category: MedicineCategory;
  form: string;
  shelfRow?: string;
  stock: number;
  price: number;
  costPrice?: number;
  discountPercent?: number;
  requiresPrescription: boolean;
  updatedAt: string;
}

export interface NewMedicineInput {
  name: string;
  genericName: string;
  category: MedicineCategory;
  form: string;
  shelfRow?: string;
  stock: number;
  price: number;
  costPrice?: number;
  discountPercent?: number;
  requiresPrescription: boolean;
}

export type PaymentMethod = 'Cash' | 'UPI' | 'Card';

export interface CounterSaleInput {
  medicineId: string;
  quantitySold: number;
  discountPercent?: number;
  customerName: string;
  customerPhone: string;
  paymentMethod: PaymentMethod;
  notes: string;
}

export interface CounterSale {
  id: string;
  medicineId: string;
  medicineName: string;
  genericName: string;
  category: MedicineCategory;
  form: string;
  quantitySold: number;
  mrpPrice?: number;
  discountPercent?: number;
  unitPrice: number;
  totalAmount: number;
  customerName: string;
  customerPhone: string;
  paymentMethod: PaymentMethod;
  notes: string;
  soldAt: string;
}

export interface StoreOwnerAccount {
  id: string;
  ownerName: string;
  storeName: string;
  email: string;
  mobile?: string;
  address?: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface CreateStoreAccountInput {
  ownerName: string;
  storeName: string;
  email: string;
  password: string;
  mobile?: string;
  address?: string;
}

export interface LoginStoreInput {
  email: string;
  password: string;
}

export interface UpdateStoreProfileInput {
  ownerName: string;
  storeName: string;
  email: string;
  mobile?: string;
  address?: string;
}
