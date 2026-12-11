// Cloud storage. Only the server talks to Firestore (see firestore.rules).
//
//   accounts/{storeId}              owner profile and password hash
//   emails/{sha256(email)}          keeps emails unique
//   stores/{storeId}                categories, next bill number, medicine count
//   stores/{storeId}/medicines/{id}
//   stores/{storeId}/sales/{billId}
//   revoked/{sha256(token)}         logged-out sessions
//   limits/{sha256(key)}            login and signup attempt counters
import crypto from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { DEFAULT_CATEGORIES } from '../defaults.js';
import {
  FIRST_BILL_NO, LimitError, MAX_CATEGORIES, MAX_MEDICINES, resolveCategory, SALES_VIEW_LIMIT,
  type Store, type StoredAccount, type StoredCounterSale, type StoredMedicine,
} from './types.js';

export const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

/** Firestore rejects `undefined`; JSON drops those keys. */
export const clean = <T>(value: T): T => JSON.parse(JSON.stringify(value));

interface StoreDoc {
  categories: string[];
  nextBillNo: number;
  medicineCount: number;
}

const emptyStore = (): StoreDoc => ({
  categories: [...DEFAULT_CATEGORIES],
  nextBillNo: FIRST_BILL_NO,
  medicineCount: 0,
});

const toMedicine = (data: any): StoredMedicine => {
  const { createdAt: _createdAt, ...medicine } = data;
  return medicine;
};

export function createFirestoreStore(db: Firestore): Store {
  const accountRef = (id: string) => db.collection('accounts').doc(id);
  const emailRef = (email: string) => db.collection('emails').doc(sha256(email));
  const storeRef = (id: string) => db.collection('stores').doc(id);
  const medRef = (storeId: string, id: string) => storeRef(storeId).collection('medicines').doc(id);

  return {
    createAccount(account, categories) {
      return db.runTransaction(async (tx) => {
        if ((await tx.get(emailRef(account.email))).exists) return false;
        tx.create(emailRef(account.email), { storeId: account.id });
        tx.create(accountRef(account.id), clean(account));
        tx.create(storeRef(account.id), { ...emptyStore(), categories });
        return true;
      });
    },
    async findAccountByEmail(email) {
      const link = await emailRef(email).get();
      if (!link.exists) return null;
      const doc = await accountRef(link.data()!.storeId).get();
      return doc.exists ? (doc.data() as StoredAccount) : null;
    },
    async getAccount(id) {
      const doc = await accountRef(id).get();
      return doc.exists ? (doc.data() as StoredAccount) : null;
    },
    saveProfile(account) {
      return db.runTransaction(async (tx) => {
        const current = (await tx.get(accountRef(account.id))).data() as StoredAccount;
        const link = await tx.get(emailRef(account.email));
        if (link.exists && link.data()!.storeId !== account.id) return false;
        if (current.email !== account.email) tx.delete(emailRef(current.email));
        tx.set(emailRef(account.email), { storeId: account.id });
        tx.set(accountRef(account.id), clean(account));
        return true;
      });
    },
    async getWorkspace(storeId) {
      const [meta, medicines, sales] = await Promise.all([
        storeRef(storeId).get(),
        storeRef(storeId).collection('medicines').orderBy('createdAt', 'desc').get(),
        storeRef(storeId).collection('sales').orderBy('soldAt', 'desc').limit(SALES_VIEW_LIMIT).get(),
      ]);
      return {
        categories: (meta.data() as StoreDoc | undefined)?.categories ?? [...DEFAULT_CATEGORIES],
        medicines: medicines.docs.map((d) => toMedicine(d.data())),
        counterSales: sales.docs.map((d) => d.data() as StoredCounterSale),
      };
    },
    addCategory(storeId, name) {
      return db.runTransaction(async (tx) => {
        const meta = ((await tx.get(storeRef(storeId))).data() as StoreDoc) ?? emptyStore();
        const category = resolveCategory(meta.categories, name);
        if (meta.categories.includes(category)) return { category, categories: meta.categories };
        if (meta.categories.length >= MAX_CATEGORIES) throw new LimitError('Category limit reached.');
        const categories = [...meta.categories, category];
        tx.set(storeRef(storeId), { ...meta, categories });
        return { category, categories };
      });
    },
    addMedicine(storeId, medicine) {
      return db.runTransaction(async (tx) => {
        const meta = ((await tx.get(storeRef(storeId))).data() as StoreDoc) ?? emptyStore();
        if (meta.medicineCount >= MAX_MEDICINES) throw new LimitError('Medicine limit reached.');
        const category = resolveCategory(meta.categories, medicine.category);
        const categories = [...meta.categories];
        if (!categories.includes(category)) {
          if (categories.length >= MAX_CATEGORIES) throw new LimitError('Category limit reached.');
          categories.push(category);
        }
        const created = clean({ ...medicine, category });
        tx.create(medRef(storeId, medicine.id), { ...created, createdAt: new Date().toISOString() });
        tx.set(storeRef(storeId), { ...meta, categories, medicineCount: meta.medicineCount + 1 });
        return { medicine: created, categories };
      });
    },
    changeStock(storeId, medicineId, next) {
      return db.runTransaction(async (tx) => {
        const doc = await tx.get(medRef(storeId, medicineId));
        if (!doc.exists) return null;
        const patch = { stock: next(doc.data()!.stock), updatedAt: new Date().toISOString() };
        tx.update(medRef(storeId, medicineId), patch);
        return toMedicine({ ...doc.data(), ...patch });
      });
    },
    deleteMedicine(storeId, medicineId) {
      return db.runTransaction(async (tx) => {
        const doc = await tx.get(medRef(storeId, medicineId));
        if (!doc.exists) return false;
        const meta = ((await tx.get(storeRef(storeId))).data() as StoreDoc) ?? emptyStore();
        tx.delete(medRef(storeId, medicineId));
        tx.set(storeRef(storeId), { ...meta, medicineCount: Math.max(0, meta.medicineCount - 1) });
        return true;
      });
    },
    recordSale(storeId, medicineId, quantity, build) {
      return db.runTransaction(async (tx) => {
        const doc = await tx.get(medRef(storeId, medicineId));
        if (!doc.exists) return 'not_found' as const;
        const medicine = toMedicine(doc.data());
        if (medicine.stock < quantity) return 'insufficient' as const;
        const meta = ((await tx.get(storeRef(storeId))).data() as StoreDoc) ?? emptyStore();
        const sale = clean(build(medicine, `CW-${meta.nextBillNo}`));
        const patch = { stock: medicine.stock - quantity, updatedAt: sale.soldAt };
        tx.update(medRef(storeId, medicineId), patch);
        tx.create(storeRef(storeId).collection('sales').doc(sale.id), sale);
        tx.set(storeRef(storeId), { ...meta, nextBillNo: meta.nextBillNo + 1 });
        return { sale, medicine: { ...medicine, ...patch } };
      });
    },
    async revokeToken(hash, expiresAt) {
      await db.collection('revoked').doc(hash).set({ expiresAt: new Date(expiresAt) });
    },
    async isRevoked(hash) {
      return (await db.collection('revoked').doc(hash).get()).exists;
    },
    hitLimit(key, max, windowMs) {
      const ref = db.collection('limits').doc(sha256(key));
      return db.runTransaction(async (tx) => {
        const now = Date.now();
        const entry = (await tx.get(ref)).data();
        const live = entry && entry.resetAt > now;
        if (live && entry.count >= max) return false;
        const count: number = live ? entry.count + 1 : 1;
        const resetAt: number = live ? entry.resetAt : now + windowMs;
        // expiresAt lets an optional Firestore TTL policy remove old counters.
        tx.set(ref, { count, resetAt, expiresAt: new Date(resetAt) });
        return true;
      });
    },
    async clearLimit(key) {
      await db.collection('limits').doc(sha256(key)).delete();
    },
  };
}
