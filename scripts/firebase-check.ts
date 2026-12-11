// Usage: npm run firebase:check   (writes, reads and deletes one test document)
import { loadEnv } from '../server/config.js';
import { createFirestore } from '../server/firebase.js';

loadEnv();
try {
  const ref = createFirestore().collection('_connection_check').doc('ping');
  await ref.set({ at: new Date().toISOString() });
  if (!(await ref.get()).exists) throw new Error('Test document could not be read back.');
  await ref.delete();
  console.log('Firebase connected. Sab theek hai.');
} catch (err) {
  console.error('Firebase connect nahi hua:', (err as Error).message);
  process.exit(1);
}
