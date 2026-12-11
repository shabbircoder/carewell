import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

/** FIREBASE_SERVICE_ACCOUNT holds the service account JSON, as text or base64. */
export function createFirestore() {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT ?? '').trim();
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set. Run: npm run firebase:setup');
  let key: { project_id?: string; client_email?: string; private_key?: string };
  try {
    key = JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
  } catch {
    // Never print the value: it contains a private key.
    throw new Error('FIREBASE_SERVICE_ACCOUNT is not valid. Run: npm run firebase:setup');
  }
  if (!key.project_id || !key.client_email || !key.private_key) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is not a service account key.');
  }
  const app =
    getApps()[0] ??
    initializeApp({
      credential: cert({
        projectId: key.project_id,
        clientEmail: key.client_email,
        privateKey: key.private_key,
      }),
    });
  return getFirestore(app);
}
