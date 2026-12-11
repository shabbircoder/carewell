export interface StoredAccount {
  id: string;
  ownerName: string;
  storeName: string;
  email: string;
  mobile?: string;
  address?: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface StoredMedicine {
  id: string;
  name: string;
  genericName: string;
  category: string;
  form: string;
  shelfRow?: string;
  stock: number;
  price: number;
  costPrice?: number;
  discountPercent?: number;
  requiresPrescription: boolean;
  updatedAt: string;
}

export interface StoredCounterSale {
  id: string;
  medicineId: string;
  medicineName: string;
  genericName: string;
  category: string;
  form: string;
  quantitySold: number;
  mrpPrice?: number;
  discountPercent?: number;
  unitPrice: number;
  totalAmount: number;
  customerName: string;
  customerPhone: string;
  paymentMethod: 'Cash' | 'UPI' | 'Card';
  notes: string;
  soldAt: string;
}

export interface Workspace {
  medicines: StoredMedicine[];
  counterSales: StoredCounterSale[];
  categories: string[];
}

export const MAX_MEDICINES = 5000;
export const MAX_CATEGORIES = 100;
/** Sales sent to the browser. Older records stay in the database. */
export const SALES_VIEW_LIMIT = 2000;
export const FIRST_BILL_NO = 1001;

export class LimitError extends Error {}

export type SaleResult =
  | { sale: StoredCounterSale; medicine: StoredMedicine }
  | 'not_found'
  | 'insufficient';

export interface Store {
  /** false when the email is already registered */
  createAccount(account: StoredAccount, categories: string[]): Promise<boolean>;
  findAccountByEmail(email: string): Promise<StoredAccount | null>;
  getAccount(id: string): Promise<StoredAccount | null>;
  /** false when another account already uses the new email */
  saveProfile(account: StoredAccount): Promise<boolean>;
  getWorkspace(storeId: string): Promise<Workspace>;
  addCategory(storeId: string, name: string): Promise<{ category: string; categories: string[] }>;
  addMedicine(storeId: string, medicine: StoredMedicine): Promise<{ medicine: StoredMedicine; categories: string[] }>;
  changeStock(storeId: string, medicineId: string, next: (current: number) => number): Promise<StoredMedicine | null>;
  deleteMedicine(storeId: string, medicineId: string): Promise<boolean>;
  recordSale(
    storeId: string,
    medicineId: string,
    quantity: number,
    build: (medicine: StoredMedicine, billId: string) => StoredCounterSale
  ): Promise<SaleResult>;
  revokeToken(tokenHash: string, expiresAt: number): Promise<void>;
  isRevoked(tokenHash: string): Promise<boolean>;
  /** Counts one attempt; false once the limit for the window is used up */
  hitLimit(key: string, max: number, windowMs: number): Promise<boolean>;
  clearLimit(key: string): Promise<void>;
}

/** Existing category with the same spelling (ignoring case), else the new one. */
export function resolveCategory(categories: string[], name: string): string {
  return categories.find((c) => c.toLowerCase() === name.toLowerCase()) ?? name;
}

export function highestBillNo(sales: Array<{ id?: string }>): number {
  return sales.reduce((max, s) => {
    const match = /^CW-(\d+)/.exec(s.id ?? '');
    return match ? Math.max(max, Number(match[1])) : max;
  }, FIRST_BILL_NO - 1);
}
