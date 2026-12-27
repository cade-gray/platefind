import { useCallback, useEffect, useRef, useState } from "react";
import { confirmCache, readCache, writeCache } from "../lib/plateCache";
import type { PlateProgress } from "../lib/plateProgress";
import { streamJsonArray } from "../lib/streamArray";
import type { ConnectionStatus, Plate } from "../types";

const API = `${(import.meta.env.VITE_API_URL ?? "https://api.platefind.app").replace(/\/+$/, "")}/plates`;
const STALE_AFTER = 30 * 24 * 60 * 60 * 1000; // a month on the road is a long time
/** How often a download reports how far it has got. */
const SHOW_EVERY_MS = 200;
/** How long to wait for the saved list before downloading without it. */
const CACHE_WAIT_MS = 3000;

/**
 * Cache-first plate list.
 *
 * The saved list renders immediately so the app is usable before — and without
 * — any network. A background refresh then tells the API which version we hold,
 * and downloads the list again only if it has changed since.
 * A failed refresh never clears what we already have; out past the last cell
 * tower the cached list *is* the product.
 */
export function usePlates() {
  const [plates, setPlates] = useState<Plate[]>([]);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [cacheRead, setCacheRead] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [failed, setFailed] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [progress, setProgress] = useState<PlateProgress | null>(null);
  // A whole list is on screen, from the cache or the network: stop showing
  // plates as they stream in and swap only when the new list is complete.
  const showingWhole = useRef(false);
  // The network list has arrived, so a slower cache read must not replace it.
  const fetched = useRef(false);
  // The API's version of the whole list on screen, if it gave one.
  const version = useRef<string | null>(null);
  const cacheReady = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let current = true;
    cacheReady.current = readCache().then((entry) => {
      if (!current) return;
      if (entry && !fetched.current) {
        setPlates(entry.plates);
        setSavedAt(entry.savedAt);
        showingWhole.current = entry.plates.length > 0;
        version.current = showingWhole.current ? (entry.version ?? null) : null;
      }
      setCacheRead(true);
    });
    return () => {
      current = false;
    };
  }, []);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    setFetching(true);
    try {
      // The saved list's version decides whether there is anything to download,
      // so read it first, but never let a stuck disk hold up the network.
      await Promise.race([cacheReady.current, new Promise((resolve) => setTimeout(resolve, CACHE_WAIT_MS))]);
      const held = version.current;
      const response = await fetch(held ? `${API}?version=${encodeURIComponent(held)}` : API, { signal });
      if (!response.ok) throw new Error(`API responded ${response.status}`);
      if (response.status === 204) {
        const at = Date.now();
        setSavedAt(at);
        setFailed(false);
        void confirmCache(at);
        return;
      }
      const header = Number(response.headers.get("X-Total-Count"));
      const total = Number.isFinite(header) && header > 0 ? header : null;
      setProgress({ loaded: 0, total });

      let arrived: Plate[] = [];
      let shownAt = 0;
      const data = await streamJsonArray<Plate>(response, (batch) => {
        arrived = arrived.concat(batch);
        const now = performance.now();
        if (now - shownAt >= SHOW_EVERY_MS) {
          shownAt = now;
          if (!showingWhole.current) setPlates(arrived);
          setProgress({ loaded: arrived.length, total });
        }
      });
      const at = Date.now();
      fetched.current = true;
      showingWhole.current = data.length > 0;
      version.current = response.headers.get("X-Plates-Version");
      setPlates(data);
      setSavedAt(at);
      setFailed(false);
      void writeCache(data, at, version.current);
    } catch (error) {
      if ((error as Error)?.name === "AbortError") return;
      console.error("Could not refresh the plate list:", error);
      // Half a first load would pass for a board missing states; drop it.
      if (!showingWhole.current) setPlates([]);
      setFailed(true);
    } finally {
      // An aborted refresh has been replaced by another, which owns these now.
      if (!signal?.aborted) {
        setFetching(false);
        setProgress(null);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    if (navigator.onLine) void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  // coming back into signal is the moment to catch up
  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      void refresh();
    };
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, [refresh]);

  const stale = savedAt !== null && Date.now() - savedAt > STALE_AFTER;

  let status: ConnectionStatus;
  if (!online) status = stale ? "stale" : "offline";
  // Half a first load has plates but no saved date yet.
  else if (fetching) status = savedAt === null || !plates.length ? "loading" : "updating";
  else if (!plates.length && !cacheRead) status = "loading";
  else if (failed) status = "error";
  else if (!plates.length) status = "loading";
  else status = "online";

  return { plates, savedAt, status, progress, refresh: () => void refresh() };
}
