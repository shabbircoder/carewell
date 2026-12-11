import { useCallback, useEffect, useState } from 'react';
import { INITIAL_MEDICINES } from '../data/initialMedicines';
import {
  CounterSale,
  CounterSaleInput,
  CreateStoreAccountInput,
  LoginStoreInput,
  MEDICINE_CATEGORIES,
  Medicine,
  NewMedicineInput,
  StoreOwnerAccount,
  UpdateStoreProfileInput,
} from '../types/medicine';

const PUBLIC_FALLBACK_STORE: StoreOwnerAccount = {
  id: 'demo-carewell',
  ownerName: 'CareWell Team',
  storeName: 'CareWell Medicals',
  email: '',
  address: '14 Health Avenue, Sector 12 Market, New Delhi 110075',
  mobile: '+91 98110 45210',
  createdAt: '2026-12-01T09:00:00Z',
  isDemo: true,
};

interface WorkspacePayload {
  medicines: Medicine[];
  counterSales: CounterSale[];
  categories: string[];
}

export function usePharmacyStore() {
  // Bearer session token kept strictly in React memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authenticatedStore, setAuthenticatedStore] =
    useState<StoreOwnerAccount | null>(null);

  const [demoStore, setDemoStore] = useState<StoreOwnerAccount>(
    PUBLIC_FALLBACK_STORE
  );
  const [demoMedicines, setDemoMedicines] =
    useState<Medicine[]>(INITIAL_MEDICINES);
  const [demoCategories, setDemoCategories] = useState<string[]>([
    ...MEDICINE_CATEGORIES,
  ]);

  const [ownerMedicines, setOwnerMedicines] = useState<Medicine[]>([]);
  const [ownerSales, setOwnerSales] = useState<CounterSale[]>([]);
  const [ownerCategories, setOwnerCategories] = useState<string[]>([
    ...MEDICINE_CATEGORIES,
  ]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/public/demo')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || cancelled) return;
        if (data.store) setDemoStore(data.store);
        if (Array.isArray(data.medicines)) setDemoMedicines(data.medicines);
        if (Array.isArray(data.categories)) setDemoCategories(data.categories);
      })
      .catch(() => {
        // Fallback already initialized
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const isAuthenticated = Boolean(authToken && authenticatedStore);
  const activeStore = authenticatedStore ?? demoStore;
  const medicines = isAuthenticated ? ownerMedicines : demoMedicines;
  const counterSales = isAuthenticated ? ownerSales : [];
  const categories = isAuthenticated ? ownerCategories : demoCategories;

  const handleUnauthorized = useCallback(() => {
    setAuthToken(null);
    setAuthenticatedStore(null);
    setOwnerMedicines([]);
    setOwnerSales([]);
    setOwnerCategories([...MEDICINE_CATEGORIES]);
  }, []);

  const authFetch = useCallback(
    async (url: string, options: RequestInit = {}) => {
      if (!authToken) {
        throw new Error('Authentication required.');
      }
      const headers = new Headers(options.headers);
      headers.set('Authorization', `Bearer ${authToken}`);
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(url, { ...options, headers });
      if (res.status === 401) {
        handleUnauthorized();
        throw new Error('Session expired. Please sign in again.');
      }
      return res;
    },
    [authToken, handleUnauthorized]
  );

  const createStoreAccount = useCallback(
    async (
      input: CreateStoreAccountInput
    ): Promise<{ account?: StoreOwnerAccount; error?: string }> => {
      try {
        const res = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = (await res.json()) as {
          token?: string;
          account?: StoreOwnerAccount;
          workspace?: WorkspacePayload;
          error?: string;
        };
        if (!res.ok || !data.token || !data.account) {
          return { error: data.error || 'Could not create store account.' };
        }

        setAuthToken(data.token);
        setAuthenticatedStore(data.account);
        setOwnerMedicines(data.workspace?.medicines ?? []);
        setOwnerSales(data.workspace?.counterSales ?? []);
        setOwnerCategories(
          data.workspace?.categories ?? [...MEDICINE_CATEGORIES]
        );
        return { account: data.account };
      } catch {
        return { error: 'Network error while creating account.' };
      }
    },
    []
  );

  const loginStoreAccount = useCallback(
    async (
      input: LoginStoreInput
    ): Promise<{ account?: StoreOwnerAccount; error?: string }> => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = (await res.json()) as {
          token?: string;
          account?: StoreOwnerAccount;
          workspace?: WorkspacePayload;
          error?: string;
        };
        if (!res.ok || !data.token || !data.account) {
          return { error: data.error || 'Invalid email or password.' };
        }

        setAuthToken(data.token);
        setAuthenticatedStore(data.account);
        setOwnerMedicines(data.workspace?.medicines ?? []);
        setOwnerSales(data.workspace?.counterSales ?? []);
        setOwnerCategories(
          data.workspace?.categories ?? [...MEDICINE_CATEGORIES]
        );
        return { account: data.account };
      } catch {
        return { error: 'Network error while signing in.' };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    if (authToken) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        });
      } catch {
        // Still clear local memory session
      }
    }
    handleUnauthorized();
  }, [authToken, handleUnauthorized]);

  const updateStoreProfile = useCallback(
    async (
      input: UpdateStoreProfileInput
    ): Promise<{ account?: StoreOwnerAccount; error?: string }> => {
      try {
        const res = await authFetch('/api/owner/profile', {
          method: 'PATCH',
          body: JSON.stringify(input),
        });
        const data = (await res.json()) as {
          account?: StoreOwnerAccount;
          error?: string;
        };
        if (!res.ok || !data.account) {
          return { error: data.error || 'Could not update store profile.' };
        }
        setAuthenticatedStore(data.account);
        return { account: data.account };
      } catch (err) {
        return {
          error:
            err instanceof Error
              ? err.message
              : 'Network error while updating profile.',
        };
      }
    },
    [authFetch]
  );

  const addCategory = useCallback(
    async (rawName: string): Promise<string> => {
      const cleaned = rawName.trim();
      if (!cleaned) return '';
      const existing = ownerCategories.find(
        (c) => c.toLowerCase() === cleaned.toLowerCase()
      );
      if (existing) return existing;

      const res = await authFetch('/api/owner/categories', {
        method: 'POST',
        body: JSON.stringify({ name: cleaned }),
      });
      const data = (await res.json()) as {
        category?: string;
        categories?: string[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to add category.');
      }
      if (Array.isArray(data.categories)) {
        setOwnerCategories(data.categories);
      }
      return data.category || cleaned;
    },
    [authFetch, ownerCategories]
  );

  const addMedicine = useCallback(
    async (input: NewMedicineInput): Promise<Medicine> => {
      const res = await authFetch('/api/owner/medicines', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      const data = (await res.json()) as {
        medicine?: Medicine;
        categories?: string[];
        error?: string;
      };
      if (!res.ok || !data.medicine) {
        throw new Error(data.error || 'Failed to add medicine.');
      }
      const created = data.medicine;
      setOwnerMedicines((prev) => [created, ...prev]);
      if (Array.isArray(data.categories)) {
        setOwnerCategories(data.categories);
      }
      return created;
    },
    [authFetch]
  );

  const updateStock = useCallback(
    async (id: string, nextStock: number) => {
      const sanitized = Math.max(0, Math.floor(nextStock));
      setOwnerMedicines((prev) =>
        prev.map((m) =>
          m.id === id
            ? { ...m, stock: sanitized, updatedAt: new Date().toISOString() }
            : m
        )
      );
      try {
        const res = await authFetch(
          `/api/owner/medicines/${encodeURIComponent(id)}/stock`,
          {
            method: 'PATCH',
            body: JSON.stringify({ stock: sanitized }),
          }
        );
        if (res.ok) {
          const data = (await res.json()) as { medicine?: Medicine };
          if (data.medicine) {
            setOwnerMedicines((prev) =>
              prev.map((m) => (m.id === id ? data.medicine! : m))
            );
          }
        }
      } catch {
        // Handled by authFetch if 401
      }
    },
    [authFetch]
  );

  const adjustStock = useCallback(
    async (id: string, delta: number) => {
      setOwnerMedicines((prev) =>
        prev.map((m) =>
          m.id === id
            ? {
                ...m,
                stock: Math.max(0, m.stock + delta),
                updatedAt: new Date().toISOString(),
              }
            : m
        )
      );
      try {
        const res = await authFetch(
          `/api/owner/medicines/${encodeURIComponent(id)}/stock`,
          {
            method: 'PATCH',
            body: JSON.stringify({ delta }),
          }
        );
        if (res.ok) {
          const data = (await res.json()) as { medicine?: Medicine };
          if (data.medicine) {
            setOwnerMedicines((prev) =>
              prev.map((m) => (m.id === id ? data.medicine! : m))
            );
          }
        }
      } catch {
        // Handled by authFetch if 401
      }
    },
    [authFetch]
  );

  const deleteMedicine = useCallback(
    async (id: string) => {
      const res = await authFetch(
        `/api/owner/medicines/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        setOwnerMedicines((prev) => prev.filter((m) => m.id !== id));
      }
    },
    [authFetch]
  );

  const recordCounterSale = useCallback(
    async (input: CounterSaleInput): Promise<CounterSale | null> => {
      try {
        const res = await authFetch('/api/owner/sales', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as {
          sale?: CounterSale;
          medicine?: Medicine;
        };
        if (data.medicine) {
          setOwnerMedicines((prev) =>
            prev.map((m) => (m.id === data.medicine!.id ? data.medicine! : m))
          );
        }
        if (data.sale) {
          setOwnerSales((prev) => [data.sale!, ...prev]);
          return data.sale;
        }
        return null;
      } catch {
        return null;
      }
    },
    [authFetch]
  );

  return {
    isAuthenticated,
    authenticatedStore,
    activeStore,
    medicines,
    counterSales,
    categories,
    createStoreAccount,
    loginStoreAccount,
    updateStoreProfile,
    logout,
    addCategory,
    addMedicine,
    updateStock,
    adjustStock,
    deleteMedicine,
    recordCounterSale,
  };
}
