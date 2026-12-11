import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/app.js';
import { createFileStore } from '../server/store/fileStore.js';
import { createFirestoreStore } from '../server/store/firestoreStore.js';
import type { Store } from '../server/store/types.js';
import { createFakeFirestore } from './fakeFirestore.js';

const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cw-')), 'db.json');

const backends: Record<string, () => Store> = {
  file: () => createFileStore(tmpFile()),
  firestore: () => createFirestoreStore(createFakeFirestore() as any),
};

async function boot(store: Store, extra: Record<string, unknown> = {}) {
  const app = createApp({ store, sessionSecret: 'x'.repeat(40), ...extra });
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, url: string, body?: unknown, token?: string, headers: Record<string, string> = {}) => {
    const res = await fetch(base + url, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: typeof body === 'string' ? body : body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let json: any = {};
    try { json = JSON.parse(text); } catch {}
    return { status: res.status, body: json, text, headers: res.headers };
  };
  const signup = (email = 'a@shop.in', password = 'Dukaan#2026') =>
    call('POST', '/api/auth/signup', { ownerName: 'A', storeName: 'S', email, password });
  return { call, signup, close: () => server.close() };
}

for (const [name, make] of Object.entries(backends)) {
  describe(`api on ${name} store`, () => {
    test('signup, login, duplicate email, no password hash leaked', async () => {
      const t = await boot(make());
      const a = await t.signup();
      assert.equal(a.status, 201);
      assert.doesNotMatch(a.text, /passwordHash|passwordSalt/);
      assert.equal((await t.signup('A@Shop.in')).status, 409);
      const l = await t.call('POST', '/api/auth/login', { email: 'a@shop.in', password: 'Dukaan#2026' });
      assert.equal(l.status, 200);
      assert.equal(l.body.workspace.categories.length, 7);
      assert.equal((await t.call('POST', '/api/auth/login', { email: 'a@shop.in', password: 'nope123' })).status, 401);
      t.close();
    });

    test('two signups at once with one email create only one account', async () => {
      const t = await boot(make());
      const r = await Promise.all([t.signup(), t.signup()]);
      assert.deepEqual(r.map((x) => x.status).sort(), [201, 409]);
      t.close();
    });

    test('inventory, sales, sequential bill numbers, tenant isolation', async () => {
      const t = await boot(make());
      const a = (await t.signup()).body.token;
      const b = (await t.signup('b@shop.in')).body.token;
      const m1 = await t.call('POST', '/api/owner/medicines', { name: 'Old', stock: 5, price: 100, discountPercent: 10 }, a);
      assert.equal(m1.status, 201);
      await new Promise((r) => setTimeout(r, 5));
      await t.call('POST', '/api/owner/medicines', { name: 'New', stock: 1, price: 1, category: 'Syrups' }, a);
      const id = m1.body.medicine.id;
      const s1 = await t.call('POST', '/api/owner/sales', { medicineId: id, quantitySold: 2 }, a);
      const s2 = await t.call('POST', '/api/owner/sales', { medicineId: id, quantitySold: 1 }, a);
      assert.equal(s1.body.sale.id, 'CW-1001');
      assert.equal(s2.body.sale.id, 'CW-1002');
      assert.equal(s1.body.sale.totalAmount, 180);
      assert.equal(s2.body.medicine.stock, 2);
      const w = (await t.call('GET', '/api/owner/workspace', undefined, a)).body.workspace;
      assert.deepEqual(w.medicines.map((m: any) => m.name), ['New', 'Old']);
      assert.deepEqual(w.counterSales.map((s: any) => s.id), ['CW-1002', 'CW-1001']);
      assert.ok(w.categories.includes('Syrups'));
      assert.equal((await t.call('PATCH', `/api/owner/medicines/${id}/stock`, { delta: 1 }, b)).status, 404);
      assert.equal((await t.call('DELETE', `/api/owner/medicines/${id}`, undefined, b)).status, 404);
      assert.equal((await t.call('POST', '/api/owner/sales', { medicineId: id, quantitySold: 1 }, b)).status, 404);
      assert.equal((await t.call('DELETE', `/api/owner/medicines/${id}`, undefined, a)).status, 200);
      t.close();
    });

    test('parallel sales cannot oversell', async () => {
      const t = await boot(make());
      const a = (await t.signup()).body.token;
      const id = (await t.call('POST', '/api/owner/medicines', { name: 'M', stock: 3, price: 10 }, a)).body.medicine.id;
      const r = await Promise.all(Array.from({ length: 6 }, () =>
        t.call('POST', '/api/owner/sales', { medicineId: id, quantitySold: 1 }, a)));
      assert.equal(r.filter((x) => x.status === 201).length, 3);
      assert.equal(new Set(r.filter((x) => x.status === 201).map((x) => x.body.sale.id)).size, 3);
      t.close();
    });

    test('ids with path characters are rejected, not crashed on', async () => {
      const t = await boot(make());
      const a = (await t.signup()).body.token;
      for (const bad of ['a%2Fb%2Fc', '..', '__x__']) {
        const r = await t.call('PATCH', `/api/owner/medicines/${bad}/stock`, { delta: 1 }, a);
        assert.equal(r.status, 404, bad);
      }
      assert.equal((await t.call('POST', '/api/owner/sales', { medicineId: 'a/b', quantitySold: 1 }, a)).status, 404);
      t.close();
    });

    test('logout kills the token', async () => {
      const t = await boot(make());
      const a = (await t.signup()).body.token;
      assert.equal((await t.call('POST', '/api/auth/logout', undefined, a)).status, 200);
      assert.equal((await t.call('GET', '/api/owner/workspace', undefined, a)).status, 401);
      t.close();
    });

    test('forged and missing tokens are refused', async () => {
      const t = await boot(make());
      const a = (await t.signup()).body.token;
      assert.equal((await t.call('GET', '/api/owner/workspace')).status, 401);
      assert.equal((await t.call('GET', '/api/owner/workspace', undefined, a.slice(0, -2) + 'zz')).status, 401);
      t.close();
    });

    test('weak passwords are refused', async () => {
      const t = await boot(make());
      for (const pw of ['123456', 'password', 'aaaaaaaa', '98765432', 'weak@shop.in']) {
        assert.equal((await t.signup('weak@shop.in', pw)).status, 400, pw);
      }
      t.close();
    });

    test('spoofed X-Forwarded-For does not bypass login limit', async () => {
      const t = await boot(make());
      await t.signup();
      let last = 0;
      for (let i = 0; i < 12; i++) {
        last = (await t.call('POST', '/api/auth/login', { email: 'a@shop.in', password: 'wrong99' }, undefined,
          { 'X-Forwarded-For': `10.0.0.${i}` })).status;
      }
      assert.equal(last, 429);
      t.close();
    });

    test('behind a trusted proxy, rotating IPs are still limited per account', async () => {
      const t = await boot(make(), { trustProxy: true });
      await t.signup();
      let last = 0;
      for (let i = 0; i < 62; i++) {
        last = (await t.call('POST', '/api/auth/login', { email: 'a@shop.in', password: 'wrong99' }, undefined,
          { 'X-Forwarded-For': `10.0.1.${i}` })).status;
      }
      assert.equal(last, 429);
      t.close();
    });

    test('signup can be closed', async () => {
      const t = await boot(make(), { allowSignup: false });
      assert.equal((await t.signup()).status, 403);
      t.close();
    });

    test('email change needs a recent login; other profile edits do not', async () => {
      let now = Date.now();
      const t = await boot(make(), { now: () => now });
      const a = (await t.signup()).body.token;
      now += 20 * 60 * 1000;
      const base = { ownerName: 'A', storeName: 'S2' };
      assert.equal((await t.call('PATCH', '/api/owner/profile', { ...base, email: 'a@shop.in' }, a)).status, 200);
      assert.equal((await t.call('PATCH', '/api/owner/profile', { ...base, email: 'new@shop.in' }, a)).status, 403);
      const fresh = (await t.call('POST', '/api/auth/login', { email: 'a@shop.in', password: 'Dukaan#2026' })).body.token;
      assert.equal((await t.call('PATCH', '/api/owner/profile', { ...base, email: 'new@shop.in' }, fresh)).status, 200);
      assert.equal((await t.call('POST', '/api/auth/login', { email: 'new@shop.in', password: 'Dukaan#2026' })).status, 200);
      assert.equal((await t.signup('a@shop.in')).status, 201);
      t.close();
    });

    test('security headers, bad JSON, unknown api route', async () => {
      const t = await boot(make(), { production: true });
      const r = await t.call('GET', '/api/public/demo');
      assert.equal(r.headers.get('x-frame-options'), 'DENY');
      assert.match(r.headers.get('content-security-policy')!, /default-src 'self'/);
      assert.equal(r.headers.get('x-powered-by'), null);
      const bad = await t.call('POST', '/api/auth/login', '{oops');
      assert.equal(bad.status, 400);
      assert.doesNotMatch(bad.text, /at |node_modules/);
      assert.equal((await t.call('GET', '/api/nothing')).status, 404);
      t.close();
    });
  });
}

test('a corrupt database file is never silently overwritten', async () => {
  const file = tmpFile();
  fs.writeFileSync(file, '{broken');
  const t = await boot(createFileStore(file));
  assert.equal((await t.signup()).status, 500);
  assert.equal(fs.readFileSync(file, 'utf8'), '{broken');
  t.close();
});

test('old-format local database still logs in and keeps bill numbers unique', async () => {
  const { hashPassword } = await import('../server/passwords.js');
  const file = tmpFile();
  const { salt, hash } = hashPassword('abc123');
  fs.writeFileSync(file, JSON.stringify({
    accounts: [{ id: 'store-1', ownerName: 'A', storeName: 'S', email: 'a@shop.in', passwordSalt: salt, passwordHash: hash, createdAt: '2026-01-01T00:00:00Z' }],
    workspaces: { 'store-1': { categories: ['Vitamins'], counterSales: [{ id: 'CW-8500' }],
      medicines: [{ id: 'med-1', name: 'M', genericName: 'G', category: 'Vitamins', form: 'x', stock: 2, price: 10, requiresPrescription: false, updatedAt: '2026-01-01T00:00:00Z' }] } },
  }));
  const t = await boot(createFileStore(file));
  const l = await t.call('POST', '/api/auth/login', { email: 'a@shop.in', password: 'abc123' });
  assert.equal(l.status, 200);
  const s = await t.call('POST', '/api/owner/sales', { medicineId: 'med-1', quantitySold: 1 }, l.body.token);
  assert.equal(s.body.sale.id, 'CW-8501');
  t.close();
});

test('importing local data into Firestore keeps accounts, stock, sales and bill numbers', async () => {
  const { importIntoFirestore } = await import('../server/store/importLocal.js');
  const { hashPassword } = await import('../server/passwords.js');
  const { salt, hash } = hashPassword('abc123');
  const db = createFakeFirestore();
  const med = (id: string) => ({ id, name: id, genericName: 'G', category: 'Vitamins', form: 'x', stock: 2, price: 10, requiresPrescription: false, updatedAt: '2026-01-01T00:00:00Z' });
  const data = {
    accounts: [{ id: 'store-1', ownerName: 'A', storeName: 'S', email: 'a@shop.in', passwordSalt: salt, passwordHash: hash, createdAt: '2026-01-01T00:00:00Z' }],
    workspaces: { 'store-1': { categories: ['Vitamins'], medicines: [med('m-new'), med('m-old')],
      counterSales: [{ id: 'CW-4000', soldAt: '2026-02-02T00:00:00Z' }, { id: 'CW-4000', soldAt: '2026-01-02T00:00:00Z' }] } },
  };
  const first = await importIntoFirestore(db as any, data as any);
  assert.deepEqual(first, { imported: 1, skipped: 0 });
  assert.deepEqual(await importIntoFirestore(db as any, data as any), { imported: 0, skipped: 1 });
  const t = await boot(createFirestoreStore(db as any));
  const l = await t.call('POST', '/api/auth/login', { email: 'a@shop.in', password: 'abc123' });
  assert.deepEqual(l.body.workspace.medicines.map((m: any) => m.id), ['m-new', 'm-old']);
  assert.deepEqual(l.body.workspace.counterSales.map((s: any) => s.id), ['CW-4000', 'CW-4000-2']);
  const s = await t.call('POST', '/api/owner/sales', { medicineId: 'm-new', quantitySold: 1 }, l.body.token);
  assert.equal(s.body.sale.id, 'CW-4001');
  t.close();
});

test('a blocked IP cannot keep creating Firestore documents', async () => {
  const db = createFakeFirestore();
  const t = await boot(createFirestoreStore(db as any));
  const limitDocs = () => [...db.docs.keys()].filter((k) => k.startsWith('limits/')).length;
  const attempt = (i: number) =>
    t.call('POST', '/api/auth/login', { email: `x${i}@shop.in`, password: 'wrong99' });
  for (let i = 0; i < 40; i++) await attempt(i);
  const before = limitDocs();
  for (let i = 40; i < 60; i++) assert.equal((await attempt(i)).status, 429);
  assert.equal(limitDocs(), before);
  t.close();
});

test('an import cut off before the email link is repaired on the next run', async () => {
  const { importIntoFirestore } = await import('../server/store/importLocal.js');
  const db = createFakeFirestore();
  const account = { id: 'store-1', ownerName: 'A', storeName: 'S', email: 'a@shop.in', passwordSalt: 's', passwordHash: 'h', createdAt: '2026-01-01T00:00:00Z' };
  await db.collection('accounts').doc('store-1').set(account);
  const result = await importIntoFirestore(db as any, { accounts: [account], workspaces: {} });
  assert.deepEqual(result, { imported: 1, skipped: 0 });
  assert.ok(await createFirestoreStore(db as any).findAccountByEmail('a@shop.in'));
});
