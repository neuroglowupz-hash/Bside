/**
 * What stays on this device: the page you are building, its photos and song,
 * and small things such as your nickname. IndexedDB has room for big files;
 * localStorage is the fallback. After ready(), reads are instant.
 */
const DB_NAME = "bside";
const STORE = "things";

type Kept = string | Blob;
const memory = new Map<string, Kept>();
let db: IDBDatabase | null = null;
let loading: Promise<void> | null = null;
let problem = false;

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    // Some locked-down browsers never answer, so do not wait for ever.
    const giveUp = setTimeout(() => resolve(null), 2500);
    const done = (value: IDBDatabase | null) => { clearTimeout(giveUp); resolve(value); };
    try {
      const request = window.indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => done(request.result);
      request.onerror = () => done(null);
    } catch {
      done(null);
    }
  });
}

function loadAll(from: IDBDatabase): Promise<void> {
  return new Promise((resolve) => {
    try {
      const request = from.transaction(STORE).objectStore(STORE).openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return resolve();
        memory.set(String(cursor.key), cursor.value as Kept);
        cursor.continue();
      };
      request.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/** Call once before reading. Safe to call as often as you like. */
export function ready(): Promise<void> {
  loading ??= (async () => {
    if (typeof window === "undefined") return;
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key?.startsWith("bside:")) memory.set(key, window.localStorage.getItem(key) ?? "");
      }
    } catch {
      // Blocked: IndexedDB may still work.
    }
    db = await openDb();
    if (db) await loadAll(db);
  })();
  return loading;
}

function write(key: string, value: Kept | null) {
  if (value === null) memory.delete(key);
  else memory.set(key, value);
  let kept = false;
  if (db) {
    try {
      const transaction = db.transaction(STORE, "readwrite");
      transaction.onerror = () => { problem = true; };
      const store = transaction.objectStore(STORE);
      if (value === null) store.delete(key);
      else store.put(value, key);
      kept = true;
    } catch {
      // Fall through to localStorage.
    }
  }
  try {
    if (typeof value === "string" && value.length < 1_000_000) window.localStorage.setItem(key, value);
    else {
      window.localStorage.removeItem(key);
      if (value !== null && !kept) problem = true;
    }
  } catch {
    if (value !== null && !kept) problem = true;
  }
}

export const getItem = (key: string): string | null => {
  const value = memory.get(key);
  return typeof value === "string" ? value : null;
};
export const setItem = (key: string, value: string) => write(key, value);
export const removeItem = (key: string) => write(key, null);
export const getFile = (key: string): Blob | null => {
  const value = memory.get(key);
  return value && typeof value !== "string" ? value : null;
};
export const setFile = (key: string, value: Blob) => write(key, value);

/** True when something could not be kept, so the page can say so. */
export const cannotKeep = () => problem;
