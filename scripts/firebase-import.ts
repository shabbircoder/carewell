// Usage: npm run firebase:import   (copies .data/saas-store-db.json into Firestore)
import fs from 'node:fs';
import { loadEnv, LOCAL_DB_FILE } from '../server/config.js';
import { createFirestore } from '../server/firebase.js';
import { readLocalData } from '../server/store/fileStore.js';
import { importIntoFirestore } from '../server/store/importLocal.js';

loadEnv();
if (!fs.existsSync(LOCAL_DB_FILE)) {
  console.error(`Local data nahi mila: ${LOCAL_DB_FILE}\nApne purane project ka .data folder yahan copy kijiye.`);
  process.exit(1);
}
try {
  const result = await importIntoFirestore(createFirestore(), readLocalData(LOCAL_DB_FILE));
  console.log(`Import poora hua. Naye stores: ${result.imported}, pehle se maujood (chhode gaye): ${result.skipped}`);
} catch (err) {
  console.error('Import fail hua:', (err as Error).message);
  process.exit(1);
}
