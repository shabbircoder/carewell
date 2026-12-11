import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { DEFAULT_CATEGORIES } from './defaults.js';
import { PUBLIC_DEMO_MEDICINES } from './demoData.js';
import { hashPassword, verifyPassword, weakPasswordReason } from './passwords.js';
import { LimitError, type Store, type StoredAccount, type StoredMedicine } from './store/types.js';

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const RECENT_LOGIN_MS = 15 * 60 * 1000;
const MINUTE = 60 * 1000;

export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

export interface AppOptions {
  store: Store;
  sessionSecret: string;
  production?: boolean;
  /** Set only when a proxy you control (such as Vercel) fills X-Forwarded-For. */
  trustProxy?: boolean;
  allowSignup?: boolean;
  now?: () => number;
}

interface Session {
  storeId: string;
  iat: number;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  account?: StoredAccount;
  session?: Session;
  token?: string;
}

const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

function cleanStr(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

/** Ids become database paths, so only plain characters are allowed. */
function cleanId(val: unknown): string {
  return typeof val === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(val) ? val : '';
}

const isEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

function optionalNumber(val: unknown): number | undefined {
  return val === undefined || val === null || val === '' ? undefined : Number(val);
}

const inRange = (n: number, max: number) => Number.isFinite(n) && n >= 0 && n <= max;

function sanitizeAccount(acc: StoredAccount) {
  return {
    id: acc.id,
    ownerName: acc.ownerName,
    storeName: acc.storeName,
    email: acc.email,
    mobile: acc.mobile,
    address: acc.address,
    createdAt: acc.createdAt,
    isDemo: false,
  };
}

export function createApp(options: AppOptions) {
  const { store, sessionSecret, production = false, trustProxy = false, allowSignup = true } = options;
  const now = options.now ?? Date.now;
  const app = express();
  app.disable('x-powered-by');
  if (trustProxy) app.set('trust proxy', 1);

  // Compared against when an email is unknown, so both cases take as long.
  const dummy = hashPassword(crypto.randomBytes(16).toString('hex'));

  const sign = (payload: string) =>
    crypto.createHmac('sha256', sessionSecret).update(payload).digest('base64url');

  function signToken(storeId: string): string {
    const session = { storeId, jti: crypto.randomBytes(8).toString('hex'), iat: now(), exp: now() + SESSION_TTL_MS };
    const payload = Buffer.from(JSON.stringify(session)).toString('base64url');
    return `${payload}.${sign(payload)}`;
  }

  function readToken(token: string): Session | null {
    const [payload, signature, extra] = token.split('.');
    if (!payload || !signature || extra !== undefined) return null;
    const expected = Buffer.from(sign(payload));
    const given = Buffer.from(signature);
    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Session;
    return session.storeId && session.exp > now() ? session : null;
  }

  // Express 4 does not catch rejected promises by itself.
  const handle =
    (fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<unknown>) =>
    (req: Request, res: Response, next: NextFunction) =>
      void fn(req as AuthenticatedRequest, res, next).catch(next);

  const requireAuth = handle(async (req, res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const token = header.slice('Bearer '.length).trim();
    const session = readToken(token);
    const account =
      session && !(await store.isRevoked(sha256(token))) ? await store.getAccount(session.storeId) : null;
    if (!session || !account) {
      return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    }
    req.account = account;
    req.session = session;
    req.token = token;
    next();
  });

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (production) {
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
      res.setHeader('Strict-Transport-Security', 'max-age=31536000');
      res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    }
    next();
  });

  app.use(['/api/auth', '/api/owner'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use('/api', express.json({ limit: '32kb' }));

  // Public demo storefront (read-only sample medicines, no private data)
  app.get('/api/public/demo', (_req, res) => {
    res.json({
      store: {
        id: 'demo-carewell',
        ownerName: 'CareWell Team',
        storeName: 'CareWell Medicals',
        email: '',
        address: '14 Health Avenue, Sector 12 Market, New Delhi 110075',
        mobile: '+91 98110 45210',
        createdAt: '2026-12-01T09:00:00Z',
        isDemo: true,
      },
      medicines: PUBLIC_DEMO_MEDICINES,
      categories: DEFAULT_CATEGORIES,
    });
  });

  app.post('/api/auth/signup', handle(async (req, res) => {
    if (!allowSignup) {
      return res.status(403).json({ error: 'New store registration is closed.' });
    }
    if (!(await store.hitLimit(`signup:${req.ip}`, 10, 60 * MINUTE))) {
      return res.status(429).json({ error: 'Too many signup requests. Please wait and try again.' });
    }

    const ownerName = cleanStr(req.body?.ownerName, 80);
    const storeName = cleanStr(req.body?.storeName, 100);
    const email = cleanStr(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!ownerName) return res.status(400).json({ error: 'Please enter owner name.' });
    if (!storeName) return res.status(400).json({ error: 'Please enter medical store name.' });
    if (!isEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    const weak = weakPasswordReason(password, email);
    if (weak) return res.status(400).json({ error: weak });

    const { salt, hash } = hashPassword(password);
    const account: StoredAccount = {
      id: `store-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`,
      ownerName,
      storeName,
      email,
      mobile: cleanStr(req.body?.mobile, 24) || undefined,
      address: cleanStr(req.body?.address, 220) || undefined,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };

    if (!(await store.createAccount(account, [...DEFAULT_CATEGORIES]))) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.' });
    }
    res.status(201).json({
      token: signToken(account.id),
      account: sanitizeAccount(account),
      workspace: { medicines: [], counterSales: [], categories: DEFAULT_CATEGORIES },
    });
  }));

  app.post('/api/auth/login', handle(async (req, res) => {
    const email = cleanStr(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password || password.length > 128) {
      return res.status(400).json({ error: 'Please enter both email and password.' });
    }

    // Per device, per device+account, then per account across all devices.
    // The device limit is first so a blocked device creates no new counters.
    const limits: Array<[string, number, number]> = [
      [`login-ip:${req.ip}`, 40, 5 * MINUTE],
      [`login:${req.ip}:${email}`, 8, 5 * MINUTE],
      // High enough that a few strangers cannot easily lock the owner out.
      [`login-email:${email}`, 60, 15 * MINUTE],
    ];
    for (const [key, max, window] of limits) {
      if (!(await store.hitLimit(key, max, window))) {
        return res.status(429).json({ error: 'Too many failed login attempts. Please wait and try again.' });
      }
    }

    const account = await store.findAccountByEmail(email);
    const valid = verifyPassword(password, account?.passwordSalt ?? dummy.salt, account?.passwordHash ?? dummy.hash);
    if (!account || !valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    await Promise.all([store.clearLimit(limits[1][0]), store.clearLimit(limits[2][0])]);

    res.json({
      token: signToken(account.id),
      account: sanitizeAccount(account),
      workspace: await store.getWorkspace(account.id),
    });
  }));

  app.post('/api/auth/logout', requireAuth, handle(async (req, res) => {
    await store.revokeToken(sha256(req.token!), req.session!.exp);
    res.json({ ok: true });
  }));

  app.get('/api/owner/workspace', requireAuth, handle(async (req, res) => {
    res.json({
      account: sanitizeAccount(req.account!),
      workspace: await store.getWorkspace(req.account!.id),
    });
  }));

  app.patch('/api/owner/profile', requireAuth, handle(async (req, res) => {
    const ownerName = cleanStr(req.body?.ownerName, 80);
    const storeName = cleanStr(req.body?.storeName, 100);
    const email = cleanStr(req.body?.email, 120).toLowerCase();

    if (!ownerName) return res.status(400).json({ error: 'Please enter owner name.' });
    if (!storeName) return res.status(400).json({ error: 'Please enter medical store name.' });
    if (!isEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (email !== req.account!.email.toLowerCase() && now() - req.session!.iat > RECENT_LOGIN_MS) {
      return res.status(403).json({ error: 'To change the email, please log out, sign in again and retry.' });
    }

    const account: StoredAccount = {
      ...req.account!,
      ownerName,
      storeName,
      email,
      mobile: cleanStr(req.body?.mobile, 24) || undefined,
      address: cleanStr(req.body?.address, 220) || undefined,
    };
    if (!(await store.saveProfile(account))) {
      return res.status(409).json({ error: 'Another store account is already using this email address.' });
    }
    res.json({ account: sanitizeAccount(account) });
  }));

  app.post('/api/owner/categories', requireAuth, handle(async (req, res) => {
    const name = cleanStr(req.body?.name, 60);
    if (!name) return res.status(400).json({ error: 'Category name is required.' });
    res.status(201).json(await store.addCategory(req.account!.id, name));
  }));

  app.post('/api/owner/medicines', requireAuth, handle(async (req, res) => {
    const name = cleanStr(req.body?.name, 120);
    const stock = Number(req.body?.stock);
    const price = Number(req.body?.price);
    const cost = optionalNumber(req.body?.costPrice);
    const discount = optionalNumber(req.body?.discountPercent);

    if (!name) return res.status(400).json({ error: 'Medicine name is required.' });
    if (!inRange(stock, 1_000_000)) {
      return res.status(400).json({ error: 'Stock quantity must be between 0 and 1,000,000.' });
    }
    if (!inRange(price, 1_000_000)) {
      return res.status(400).json({ error: 'MRP / Price must be between 0 and 1,000,000.' });
    }
    if (discount !== undefined && !inRange(discount, 99)) {
      return res.status(400).json({ error: 'Discount must be between 0 and 99%.' });
    }
    if (cost !== undefined && !inRange(cost, 1_000_000)) {
      return res.status(400).json({ error: 'Cost price must be between 0 and 1,000,000.' });
    }

    const medicine: StoredMedicine = {
      id: `med-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`,
      name,
      genericName: cleanStr(req.body?.genericName, 160) || 'Standard Formulation',
      category: cleanStr(req.body?.category, 60) || DEFAULT_CATEGORIES[0],
      form: cleanStr(req.body?.form, 80) || '1 Unit',
      shelfRow: cleanStr(req.body?.shelfRow, 60) || undefined,
      stock: Math.floor(stock),
      price: Number(price.toFixed(2)),
      costPrice: cost !== undefined ? Number(cost.toFixed(2)) : undefined,
      discountPercent: discount ? Number(discount.toFixed(2)) : undefined,
      requiresPrescription: Boolean(req.body?.requiresPrescription),
      updatedAt: new Date().toISOString(),
    };
    res.status(201).json(await store.addMedicine(req.account!.id, medicine));
  }));

  app.patch('/api/owner/medicines/:id/stock', requireAuth, handle(async (req, res) => {
    const id = cleanId(req.params.id);
    const { stock, delta } = req.body ?? {};
    let next: (current: number) => number;
    if (typeof stock === 'number' && inRange(stock, 1_000_000)) {
      next = () => Math.floor(stock);
    } else if (typeof delta === 'number' && Number.isFinite(delta) && Math.abs(delta) <= 100_000) {
      next = (current) => Math.min(1_000_000, Math.max(0, current + Math.trunc(delta)));
    } else {
      return res.status(400).json({ error: 'Provide a valid finite stock or delta.' });
    }
    const medicine = id ? await store.changeStock(req.account!.id, id, next) : null;
    if (!medicine) return res.status(404).json({ error: 'Medicine not found.' });
    res.json({ medicine });
  }));

  app.delete('/api/owner/medicines/:id', requireAuth, handle(async (req, res) => {
    const id = cleanId(req.params.id);
    if (!id || !(await store.deleteMedicine(req.account!.id, id))) {
      return res.status(404).json({ error: 'Medicine not found.' });
    }
    res.json({ ok: true });
  }));

  app.post('/api/owner/sales', requireAuth, handle(async (req, res) => {
    const medicineId = cleanStr(req.body?.medicineId, 80);
    const quantity = Math.floor(Number(req.body?.quantitySold));
    const invoiceDiscount = optionalNumber(req.body?.discountPercent);
    const method = req.body?.paymentMethod;

    if (!medicineId || !Number.isFinite(quantity) || quantity <= 0 || quantity > 100_000) {
      return res.status(400).json({ error: 'Valid medicine and quantity required.' });
    }
    if (invoiceDiscount !== undefined && !inRange(invoiceDiscount, 99)) {
      return res.status(400).json({ error: 'Discount must be between 0% and 99%.' });
    }

    const result = !cleanId(medicineId)
      ? 'not_found'
      : await store.recordSale(req.account!.id, medicineId, quantity, (medicine, billId) => {
          const discount =
            invoiceDiscount !== undefined ? Number(invoiceDiscount.toFixed(2)) : medicine.discountPercent;
          const percent = Math.min(99, Math.max(0, Number(discount) || 0));
          const unitPrice = Number((medicine.price * (1 - percent / 100)).toFixed(2));
          return {
            id: billId,
            medicineId: medicine.id,
            medicineName: medicine.name,
            genericName: medicine.genericName,
            category: medicine.category,
            form: medicine.form,
            quantitySold: quantity,
            mrpPrice: medicine.price,
            discountPercent: discount ? discount : undefined,
            unitPrice,
            totalAmount: Number((unitPrice * quantity).toFixed(2)),
            customerName: cleanStr(req.body?.customerName, 80) || 'Walk-in Customer',
            customerPhone: cleanStr(req.body?.customerPhone, 24),
            paymentMethod: method === 'UPI' || method === 'Card' ? method : 'Cash',
            notes: cleanStr(req.body?.notes, 200),
            soldAt: new Date().toISOString(),
          };
        });

    if (result === 'not_found') return res.status(404).json({ error: 'Medicine not found.' });
    if (result === 'insufficient') return res.status(400).json({ error: 'Insufficient stock for this sale.' });
    res.status(201).json(result);
  }));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof LimitError) return void res.status(400).json({ error: err.message });
    if (err?.status === 400 || err?.status === 413) {
      return void res.status(err.status).json({ error: 'Invalid request.' });
    }
    console.error('Request failed:', err?.message);
    res.status(500).json({ error: 'Server error. Please try again.' });
  });

  return app;
}
