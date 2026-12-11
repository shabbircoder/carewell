// In-memory stand-in for the part of Firestore used by server/store/firestoreStore.ts.
// It is NOT a replacement for testing against a real Firebase project.
type Data = Record<string, any>;

export function createFakeFirestore() {
  const docs = new Map<string, Data>();
  let queue: Promise<unknown> = Promise.resolve();

  // Real Firestore rejects `undefined` values, so the fake does too.
  const check = (v: any, at: string) => {
    if (v === undefined) throw new Error(`Firestore: undefined value at ${at}`);
    if (v && typeof v === 'object') for (const k of Object.keys(v)) check(v[k], `${at}.${k}`);
  };
  const clone = <T>(v: T): T => (v === undefined ? v : structuredClone(v));

  const snap = (path: string) => ({
    exists: docs.has(path),
    id: path.split('/').pop()!,
    ref: docRef(path),
    data: () => clone(docs.get(path)),
  });

  function write(op: string, path: string, data?: Data) {
    if (op === 'delete') return void docs.delete(path);
    check(data, path);
    if (op === 'create' && docs.has(path)) throw new Error('ALREADY_EXISTS');
    if (op === 'update' && !docs.has(path)) throw new Error('NOT_FOUND');
    docs.set(path, op === 'update' ? { ...docs.get(path), ...clone(data!) } : clone(data!));
  }

  function docRef(path: string): any {
    return {
      path,
      id: path.split('/').pop()!,
      collection: (name: string) => colRef(`${path}/${name}`),
      get: async () => snap(path),
      set: async (d: Data) => write('set', path, d),
      create: async (d: Data) => write('create', path, d),
      update: async (d: Data) => write('update', path, d),
      delete: async () => write('delete', path),
    };
  }

  function query(prefix: string, order?: [string, string], max?: number): any {
    return {
      orderBy: (f: string, dir = 'asc') => query(prefix, [f, dir], max),
      limit: (n: number) => query(prefix, order, n),
      get: async () => {
        let paths = [...docs.keys()].filter(
          (p) => p.startsWith(`${prefix}/`) && !p.slice(prefix.length + 1).includes('/')
        );
        if (order) {
          const [f, dir] = order;
          paths.sort((a, b) => {
            const x = docs.get(a)![f], y = docs.get(b)![f];
            return (x < y ? -1 : x > y ? 1 : 0) * (dir === 'desc' ? -1 : 1);
          });
        }
        if (max !== undefined) paths = paths.slice(0, max);
        return { docs: paths.map(snap), size: paths.length, empty: paths.length === 0 };
      },
    };
  }

  const colRef = (path: string): any => ({
    ...query(path),
    doc: (id: string) => docRef(`${path}/${id}`),
  });

  return {
    docs,
    collection: colRef,
    // Transactions run one at a time; all reads must come before writes.
    runTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
      const run = queue.then(async () => {
        const pending: Array<[string, string, Data?]> = [];
        const tx = {
          get: async (ref: any) => {
            if (pending.length) throw new Error('Firestore: read after write in transaction');
            return ref.get();
          },
          set: (r: any, d: Data) => void pending.push(['set', r.path, d]),
          create: (r: any, d: Data) => void pending.push(['create', r.path, d]),
          update: (r: any, d: Data) => void pending.push(['update', r.path, d]),
          delete: (r: any) => void pending.push(['delete', r.path]),
        };
        const out = await fn(tx);
        for (const [op, p, d] of pending) write(op, p, d);
        return out;
      });
      queue = run.catch(() => {});
      return run;
    },
  };
}
