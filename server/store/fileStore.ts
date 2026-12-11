// Local development storage (.data/saas-store-db.json).
// Every method reads and writes without awaiting in between, so one server
// process cannot interleave two updates.
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_CATEGORIES } from '../defaults.js';
import {
  highestBillNo, LimitError, MAX_CATEGORIES, MAX_MEDICINES, resolveCategory,
  SALES_VIEW_LIMIT, type Store, type StoredAccount, type Workspace,
} from './types.js';

export interface LocalData {
  accounts: StoredAccount[];
  workspaces: Record<string, Workspace & { nextBillNo?: number }>;
}

export function readLocalData(file: string): LocalData {
  if (!fs.existsSync(file)) return { accounts: [], workspaces: {} };
  // A damaged file must stop the request: saving over it would destroy the data.
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<LocalData>;
  if (!Array.isArray(parsed.accounts) || !parsed.workspaces) {
    throw new Error(`Database file ${file} is damaged. Restore it from ${file}.bak`);
  }
  return parsed as LocalData;
}

export function createFileStore(file: string): Store {
  const revoked = new Map<string, number>();
  const limits = new Map<string, { count: number; resetAt: number }>();

  const read = () => readLocalData(file);
  const write = (data: LocalData) => {
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    if (fs.existsSync(file)) fs.copyFileSync(file, `${file}.bak`);
    fs.writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 2), { mode: 0o600 });
    fs.renameSync(`${file}.tmp`, file);
  };
  const workspaceOf = (data: LocalData, id: string) =>
    (data.workspaces[id] ??= { medicines: [], counterSales: [], categories: [...DEFAULT_CATEGORIES] });

  return {
    async createAccount(account, categories) {
      const data = read();
      if (data.accounts.some((a) => a.email.toLowerCase() === account.email)) return false;
      data.accounts.unshift(account);
      data.workspaces[account.id] = { medicines: [], counterSales: [], categories };
      write(data);
      return true;
    },
    async findAccountByEmail(email) {
      return read().accounts.find((a) => a.email.toLowerCase() === email) ?? null;
    },
    async getAccount(id) {
      return read().accounts.find((a) => a.id === id) ?? null;
    },
    async saveProfile(account) {
      const data = read();
      if (data.accounts.some((a) => a.id !== account.id && a.email.toLowerCase() === account.email)) {
        return false;
      }
      data.accounts = data.accounts.map((a) => (a.id === account.id ? account : a));
      write(data);
      return true;
    },
    async getWorkspace(storeId) {
      const { medicines, counterSales, categories } = workspaceOf(read(), storeId);
      return { medicines, categories, counterSales: counterSales.slice(0, SALES_VIEW_LIMIT) };
    },
    async addCategory(storeId, name) {
      const data = read();
      const ws = workspaceOf(data, storeId);
      const category = resolveCategory(ws.categories, name);
      if (!ws.categories.includes(category)) {
        if (ws.categories.length >= MAX_CATEGORIES) throw new LimitError('Category limit reached.');
        ws.categories.push(category);
        write(data);
      }
      return { category, categories: ws.categories };
    },
    async addMedicine(storeId, medicine) {
      const data = read();
      const ws = workspaceOf(data, storeId);
      if (ws.medicines.length >= MAX_MEDICINES) throw new LimitError('Medicine limit reached.');
      const category = resolveCategory(ws.categories, medicine.category);
      if (!ws.categories.includes(category)) {
        if (ws.categories.length >= MAX_CATEGORIES) throw new LimitError('Category limit reached.');
        ws.categories.push(category);
      }
      const created = { ...medicine, category };
      ws.medicines.unshift(created);
      write(data);
      return { medicine: created, categories: ws.categories };
    },
    async changeStock(storeId, medicineId, next) {
      const data = read();
      const med = workspaceOf(data, storeId).medicines.find((m) => m.id === medicineId);
      if (!med) return null;
      med.stock = next(med.stock);
      med.updatedAt = new Date().toISOString();
      write(data);
      return med;
    },
    async deleteMedicine(storeId, medicineId) {
      const data = read();
      const ws = workspaceOf(data, storeId);
      const before = ws.medicines.length;
      ws.medicines = ws.medicines.filter((m) => m.id !== medicineId);
      if (ws.medicines.length === before) return false;
      write(data);
      return true;
    },
    async recordSale(storeId, medicineId, quantity, build) {
      const data = read();
      const ws = workspaceOf(data, storeId);
      const med = ws.medicines.find((m) => m.id === medicineId);
      if (!med) return 'not_found';
      if (med.stock < quantity) return 'insufficient';
      const billNo = ws.nextBillNo ?? highestBillNo(ws.counterSales) + 1;
      const sale = build(med, `CW-${billNo}`);
      ws.nextBillNo = billNo + 1;
      med.stock -= quantity;
      med.updatedAt = sale.soldAt;
      ws.counterSales.unshift(sale);
      write(data);
      return { sale, medicine: med };
    },
    // Sessions and attempt counters only need to live as long as the local process.
    async revokeToken(hash, expiresAt) {
      revoked.set(hash, expiresAt);
    },
    async isRevoked(hash) {
      return (revoked.get(hash) ?? 0) > Date.now();
    },
    async hitLimit(key, max, windowMs) {
      const now = Date.now();
      if (limits.size > 500) {
        for (const [k, v] of limits) if (v.resetAt <= now) limits.delete(k);
      }
      const entry = limits.get(key);
      if (!entry || entry.resetAt <= now) {
        limits.set(key, { count: 1, resetAt: now + windowMs });
        return true;
      }
      if (entry.count >= max) return false;
      entry.count += 1;
      return true;
    },
    async clearLimit(key) {
      limits.delete(key);
    },
  };
}
