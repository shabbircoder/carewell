import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import { createFirestore } from './firebase.js';
import { createFileStore } from './store/fileStore.js';
import { createFirestoreStore } from './store/firestoreStore.js';

export const LOCAL_DB_FILE = path.resolve(process.cwd(), '.data', 'saas-store-db.json');

export function loadEnv(): void {
  dotenv.config({ path: ['.env.local', '.env'], quiet: true });
}

export function appOptionsFromEnv(production: boolean) {
  const onVercel = Boolean(process.env.VERCEL);
  const hasFirebase = Boolean(process.env.FIREBASE_SERVICE_ACCOUNT);
  let sessionSecret = process.env.SESSION_SECRET ?? '';

  if (onVercel && !hasFirebase) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is missing in Vercel Environment Variables.');
  }
  if (onVercel && sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET (32+ characters) is missing in Vercel Environment Variables.');
  }
  // Locally a random secret is fine: a restart just signs everyone out.
  if (sessionSecret.length < 32) sessionSecret = crypto.randomBytes(32).toString('hex');

  return {
    store: hasFirebase ? createFirestoreStore(createFirestore()) : createFileStore(LOCAL_DB_FILE),
    storageName: hasFirebase ? 'Firebase Firestore' : 'local file (.data)',
    sessionSecret,
    production,
    trustProxy: onVercel || process.env.TRUST_PROXY === 'true',
    allowSignup: process.env.ALLOW_SIGNUP !== 'false',
  };
}
