import { useCallback, useEffect, useRef, useState } from "react";
import { readCache, writeCache } from "../lib/plateCache";
import { streamJsonArray } from "../lib/streamArray";
import type { ConnectionStatus, Plate } from "../types";

const API = "https://api.platefind.app/plates";
const STALE_AFTER = 30 * 24 * 60 * 60 * 1000; // a month on the road is a long time
/** How often a first load shows the plates that have arrived so far. */
const SHOW_EVERY_MS = 200;

/** How far a first load has got: plates in so far, and the total when the API says. */
export interface PlateProgress {
  loaded: number;
  total: number | null;
}

/**
 * Cache-first plate list.
 *
 * The saved list renders immediately so the app is usable before — and without
 * — any network, then a background refresh replaces it if the API answers.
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

  // The saved list is read alongside the first fetch rather than before it, so
  // a slow disk never holds up the network.
  useEffect(() => {
    let current = true;
    void readCache().then((entry) => {
      if (!current) return;
      if (entry && !fetched.current) {
        setPlates(entry.plates);
        setSavedAt(entry.savedAt);
        setProgress(null);
        showingWhole.current = entry.plates.length > 0;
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
      const response = await fetch(API, { signal });
      if (!response.ok) throw new Error(`API responded ${response.status}`);
      const header = Number(response.headers.get("X-Total-Count"));
      const total = Number.isFinite(header) && header > 0 ? header : null;
      if (!showingWhole.current) setProgress({ loaded: 0, total });

      let arrived: Plate[] = [];
      let shownAt = 0;
      const data = await streamJsonArray<Plate>(response, (batch) => {
        arrived = arrived.concat(batch);
        const now = performance.now();
        if (!showingWhole.current && now - shownAt >= SHOW_EVERY_MS) {
          shownAt = now;
          setPlates(arrived);
          setProgress({ loaded: arrived.length, total });
        }
      });
      const at = Date.now();
      fetched.current = true;
      showingWhole.current = data.length > 0;
      setPlates(data);
      setSavedAt(at);
      setFailed(false);
      void writeCache(data, at);
    } catch (error) {
      if ((error as Error)?.name === "AbortError") return;
      console.error("Could not refresh the plate list:", error);
      // Half a first load would pass for a board missing states; drop it.
      if (!showingWhole.current) setPlates([]);
      setFailed(true);
    } finally {
      setFetching(false);
      setProgress(null);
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
  else if (fetching) status = progress || !plates.length ? "loading" : "updating";
  else if (!plates.length && !cacheRead) status = "loading";
  else if (failed) status = "error";
  else if (!plates.length) status = "loading";
  else status = "online";

  return { plates, savedAt, status, progress, refresh: () => void refresh() };
}
