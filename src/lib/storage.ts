/**
 * Archivio locale del browser.
 * - localStorage: dati piccoli (preferiti, voti, profilo, impostazioni).
 * - IndexedDB: dati grandi (Secret Nook con foto, foto del profilo).
 * Restano salvati anche chiudendo il browser, ma solo su questo dispositivo
 * e su questo browser. Per passare a un database online basterà sostituire
 * questo modulo e ./secretRepo.ts: le schermate non cambiano.
 */
const PREFIX = 'nook:';

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string) {
  try { window.localStorage.removeItem(PREFIX + key); } catch { /* niente da fare */ }
}

// ---------------- IndexedDB ----------------
const DB_NAME = 'nook';
const DB_VERSION = 1;
export type StoreName = 'secrets' | 'kv';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) { reject(new Error('IndexedDB non disponibile')); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('secrets')) db.createObjectStore('secrets', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  dbPromise.catch(() => { dbPromise = null; });
  return dbPromise;
}

function tx<T>(store: StoreName, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return openDb().then((db) => new Promise<T | undefined>((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = run(t.objectStore(store));
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error ?? new Error('Operazione annullata'));
  }));
}

export const idb = {
  getAll: <T>(store: StoreName) => tx<T[]>(store, 'readonly', (s) => s.getAll() as IDBRequest<T[]>).then((r) => r ?? []),
  get: <T>(store: StoreName, key: string) => tx<T>(store, 'readonly', (s) => s.get(key) as IDBRequest<T>),
  put: (store: StoreName, value: unknown, key?: string) => tx(store, 'readwrite', (s) => { s.put(value, key); }),
  delete: (store: StoreName, key: string) => tx(store, 'readwrite', (s) => { s.delete(key); }),
  clear: (store: StoreName) => tx(store, 'readwrite', (s) => { s.clear(); }),
};
