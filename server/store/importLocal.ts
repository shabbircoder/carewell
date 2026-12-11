// Copies the local .data database into Firestore. Safe to run again:
// stores that are already there are left untouched.
import type { Firestore } from 'firebase-admin/firestore';
import type { LocalData } from './fileStore.js';
import { clean, sha256 } from './firestoreStore.js';
import { highestBillNo } from './types.js';

export async function importIntoFirestore(db: Firestore, data: LocalData) {
  let imported = 0;
  let skipped = 0;
  for (const original of data.accounts) {
    const account = { ...original, email: original.email.toLowerCase() };
    const accountRef = db.collection('accounts').doc(account.id);
    const emailRef = db.collection('emails').doc(sha256(account.email));
    // The email link is written together with the account, so it marks "done".
    if ((await emailRef.get()).exists) {
      skipped += 1;
      continue;
    }
    const saved = await accountRef.get();
    if (saved.exists) {
      // Account without its link: restore only the link, never overwrite stock.
      if (saved.data()!.email === account.email) {
        await emailRef.set({ storeId: account.id });
        imported += 1;
      } else {
        skipped += 1;
      }
      continue;
    }
    const ws = data.workspaces[account.id] ?? { medicines: [], counterSales: [], categories: [] };
    const storeRef = db.collection('stores').doc(account.id);

    // Local lists are newest first; keep that order through createdAt.
    const base = Date.now();
    for (const [i, medicine] of ws.medicines.entries()) {
      await storeRef.collection('medicines').doc(medicine.id)
        .set(clean({ ...medicine, createdAt: new Date(base - i).toISOString() }));
    }

    // Old bill numbers were random, so repeats get a suffix instead of overwriting.
    const seen = new Map<string, number>();
    for (const sale of ws.counterSales) {
      const n = (seen.get(sale.id) ?? 0) + 1;
      seen.set(sale.id, n);
      const id = n === 1 ? sale.id : `${sale.id}-${n}`;
      await storeRef.collection('sales').doc(id).set(clean({ ...sale, id }));
    }

    await storeRef.set({
      categories: ws.categories,
      nextBillNo: ws.nextBillNo ?? highestBillNo(ws.counterSales) + 1,
      medicineCount: ws.medicines.length,
    });
    // Written last: an interrupted import is simply redone on the next run.
    await db.runTransaction(async (tx) => {
      tx.set(accountRef, clean(account));
      tx.set(emailRef, { storeId: account.id });
    });
    imported += 1;
  }
  return { imported, skipped };
}
