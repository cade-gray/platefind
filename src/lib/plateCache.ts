import type { Plate } from "../types";

/**
 * The saved plate list, kept in IndexedDB.
 *
 * The list is tens of megabytes, mostly plate artwork, which is many times what
 * localStorage will hold, so it lives in IndexedDB instead. Records are stored
 * as structured clones, so there is no JSON round trip on either side.
 */
export interface CacheEntry {
  /** When the list was last known to match the server. */
  savedAt: number;
  plates: Plate[];
  /** The API's hash of this list; missing if saved before the API sent one. */
  version?: string | null;
}

const DB_NAME = "platefind";
const STORE = "cache";
const KEY = "plates";
/** When an unchanged list was last confirmed, kept apart so that confirming it doesn't rewrite it. */
const CHECKED_KEY = "platesCheckedAt";
/** Where the list lived before it outgrew localStorage. */
const LEGACY_KEY = "platefind:plateCache";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("IndexedDB is blocked by another tab"));
  });
}

function valid(entry: unknown): entry is CacheEntry {
  const candidate = entry as CacheEntry | null;
  return Array.isArray(candidate?.plates) && typeof candidate?.savedAt === "number";
}

/** A list saved by an older build in localStorage, if one fitted. Removed once read. */
function readLegacy(): CacheEntry | null {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    localStorage.removeItem(LEGACY_KEY);
    const parsed: unknown = JSON.parse(raw);
    return valid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function readCache(): Promise<CacheEntry | null> {
  const legacy = readLegacy();
  try {
    const db = await openDb();
    const [stored, checkedAt] = await new Promise<[unknown, unknown]>((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const list = tx.objectStore(STORE).get(KEY);
      const checked = tx.objectStore(STORE).get(CHECKED_KEY);
      tx.oncomplete = () => resolve([list.result, checked.result]);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    db.close();
    if (valid(stored)) {
      return typeof checkedAt === "number" ? { ...stored, savedAt: Math.max(stored.savedAt, checkedAt) } : stored;
    }
  } catch {
    // private browsing or storage disabled: fall through
  }
  if (legacy) void writeCache(legacy.plates, legacy.savedAt);
  return legacy;
}

async function put(value: unknown, key: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  db.close();
}

/** Notes that the saved list still matches the server. Never throws. */
export async function confirmCache(at: number): Promise<void> {
  try {
    await put(at, CHECKED_KEY);
  } catch {
    // only the "saved" date suffers
  }
}

/** Saves the list; resolves to whether it was saved. Never throws. */
export async function writeCache(plates: Plate[], savedAt: number, version: string | null = null): Promise<boolean> {
  try {
    await put({ savedAt, plates, version } satisfies CacheEntry, KEY);
    return true;
  } catch (error) {
    // over quota or storage disabled: the session still works, it just won't
    // survive going offline
    console.warn("Could not save the plate list for offline use:", error);
    return false;
  }
}
