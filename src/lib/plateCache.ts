import type { Plate } from "../types";

/**
 * The saved plate list, kept in IndexedDB.
 *
 * The list is over 15 MB, mostly plate artwork, which is three times what
 * localStorage will hold, so it lives in IndexedDB instead. Records are stored
 * as structured clones, so there is no JSON round trip on either side.
 */
export interface CacheEntry {
  savedAt: number;
  plates: Plate[];
}

const DB_NAME = "platefind";
const STORE = "cache";
const KEY = "plates";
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
    const stored = await new Promise<unknown>((resolve, reject) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).get(KEY);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    if (valid(stored)) return stored;
  } catch {
    // private browsing or storage disabled: fall through
  }
  if (legacy) void writeCache(legacy.plates, legacy.savedAt);
  return legacy;
}

/** Saves the list; resolves to whether it was saved. Never throws. */
export async function writeCache(plates: Plate[], savedAt: number): Promise<boolean> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({ savedAt, plates } satisfies CacheEntry, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch (error) {
    // over quota or storage disabled: the session still works, it just won't
    // survive going offline
    console.warn("Could not save the plate list for offline use:", error);
    return false;
  }
}
