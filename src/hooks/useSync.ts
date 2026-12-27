import { useCallback, useEffect, useRef, useState } from "react";
import { finishSignIn, forgetAccount, readAccount, signOut as endSession, startSignIn, type Account } from "../lib/account";
import {
  applyRemote,
  confirm,
  diff,
  emptyPending,
  everything,
  isEmpty,
  merge,
  oneActiveTrip,
  type Pending,
  type SightingRecord,
  type Snapshot,
  type TripRecord,
} from "../lib/syncJournal";

const SYNC_URL = `${(import.meta.env.VITE_API_URL ?? "https://api.platefind.app").replace(/\/+$/, "")}/sync`;
const PENDING_KEY = "platefind:syncPending";
const CURSOR_KEY = "platefind:syncCursor";
const SYNCED_AT_KEY = "platefind:syncedAt";
/** Changes wait this long, so a run of taps goes up in one request. */
const DEBOUNCE = 1500;
/** How long signing out waits for the last changes to go up. */
const SIGN_OUT_WAIT = 8000;

export type SyncStatus = "off" | "signing-in" | "syncing" | "synced" | "offline" | "error";

function readPending(): Pending {
  try {
    const parsed = JSON.parse(localStorage.getItem(PENDING_KEY) ?? "null");
    if (parsed && typeof parsed.trips === "object" && typeof parsed.sightings === "object") return parsed;
  } catch {
    // fall through
  }
  return emptyPending();
}

function readNumber(key: string) {
  const value = Number(localStorage.getItem(key));
  return Number.isFinite(value) ? value : 0;
}

function store(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
  } catch {
    // storage full or disabled: sync still works for this visit
  }
}

interface SyncResponse {
  cursor: number;
  trips: TripRecord[];
  sightings: SightingRecord[];
}

/**
 * Keeps the trips and passport in step with the player's account.
 *
 * The device stays the working copy, signed in or not. Every change is
 * recorded as a pending record the moment it happens (so its time is when the
 * player made it, even offline), then sent with the next sync. A sync pushes
 * the pending records, pulls whatever changed on other devices, and folds it in.
 *
 * Signing out sends what is still pending, then calls `clear` to take the
 * player's trips and passport off the device; the account keeps them.
 */
export function useSync(state: Snapshot, replace: (next: Snapshot) => void, clear: () => void) {
  const [account, setAccount] = useState<Account | null>(readAccount);
  const [status, setStatus] = useState<SyncStatus>(() => (readAccount() ? "syncing" : "off"));
  const [error, setError] = useState<string | null>(null);
  const [syncedAt, setSyncedAt] = useState<number | null>(() => readNumber(SYNCED_AT_KEY) || null);

  /** Back from the login page, with the sign-in not finished yet. */
  const [returning, setReturning] = useState(() => new URLSearchParams(window.location.search).has("code"));
  const [signingOut, setSigningOut] = useState(false);
  /** Changes a sign-out could not send, waiting for the player to decide. */
  const [unsynced, setUnsynced] = useState(0);

  const stateRef = useRef(state);
  stateRef.current = state;
  const accountRef = useRef(account);
  accountRef.current = account;
  /** The state the last diff was taken against. */
  const baseline = useRef(state);
  const pending = useRef<Pending>(readPending());
  /** The sync running now, if one is. */
  const running = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  const setPending = (next: Pending) => {
    pending.current = next;
    store(PENDING_KEY, isEmpty(next) ? null : next);
  };

  const syncOnce = useCallback(async (current: Account) => {
    setStatus("syncing");

    const sent = pending.current;
    try {
      const response = await fetch(SYNC_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${current.token}` },
        body: JSON.stringify({
          cursor: readNumber(CURSOR_KEY),
          trips: Object.values(sent.trips),
          sightings: Object.values(sent.sightings),
        }),
      });

      if (accountRef.current?.token !== current.token) return; // signed out meanwhile
      if (response.status === 401) {
        // Signed out somewhere else, or the token was revoked. The plates stay.
        forgetAccount();
        accountRef.current = null; // now, not next render: a sign-out may be waiting on this
        setAccount(null);
        setPending(emptyPending());
        store(CURSOR_KEY, null);
        setStatus("off");
        setError("You were signed out. Sign in again to keep syncing.");
        return;
      }
      if (!response.ok) throw new Error(`sync ${response.status}`);
      const body = (await response.json()) as SyncResponse;
      if (accountRef.current?.token !== current.token) return; // signed out meanwhile

      setPending(confirm(pending.current, sent));
      store(CURSOR_KEY, String(body.cursor));

      const merged = applyRemote(stateRef.current, body, pending.current);
      // The diff effect compares against this, so the merge itself is not
      // recorded as a local change; only the one-active-trip fix-up is.
      baseline.current = merged;
      replace(oneActiveTrip(merged));

      const now = Date.now();
      store(SYNCED_AT_KEY, String(now));
      setSyncedAt(now);
      setError(null);
      setStatus("synced");
    } catch {
      if (accountRef.current?.token !== current.token) return;
      setStatus(navigator.onLine ? "error" : "offline");
    }
  }, [replace]);

  /** One sync at a time: asking during one runs another straight after it. */
  const sync = useCallback(async () => {
    const current = accountRef.current;
    if (!current) return;
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = syncOnce(current);
    await running.current;
    running.current = null;
    if (again.current) {
      again.current = false;
      void sync();
    }
  }, [syncOnce]);

  // Record every change as it happens.
  useEffect(() => {
    if (!accountRef.current) {
      baseline.current = state;
      return;
    }
    const changes = diff(baseline.current, state, Date.now());
    baseline.current = state;
    if (isEmpty(changes)) return;
    setPending(merge(pending.current, changes));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void sync(), DEBOUNCE);
  }, [state, sync]);

  // Coming back from the login page, or opening the app already signed in.
  useEffect(() => {
    let cancelled = false;
    finishSignIn()
      .then((signedIn) => {
        if (cancelled) return;
        setReturning(false);
        if (signedIn) {
          // First sync for this account on this device: send everything here,
          // so it merges with whatever the account already has.
          setPending(merge(everything(stateRef.current, Date.now()), pending.current));
          store(CURSOR_KEY, null);
          accountRef.current = signedIn;
          setAccount(signedIn);
          setError(null);
        }
        if (accountRef.current) void sync();
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setReturning(false);
        setError(err.message);
        setStatus(accountRef.current ? "error" : "off");
      });
    return () => {
      cancelled = true;
    };
  }, [sync]);

  // Catch up when the connection comes back or the app is reopened.
  useEffect(() => {
    const kick = () => {
      if (document.visibilityState === "visible") void sync();
    };
    window.addEventListener("online", kick);
    document.addEventListener("visibilitychange", kick);
    return () => {
      window.removeEventListener("online", kick);
      document.removeEventListener("visibilitychange", kick);
    };
  }, [sync]);

  const signIn = useCallback(() => {
    setStatus("signing-in");
    setError(null);
    startSignIn().catch(() => {
      setStatus("off");
      setError("Couldn't open the sign-in page.");
    });
  }, []);

  /** Signs out and clears the device, whether or not everything was sent. */
  const finishSignOut = useCallback(() => {
    setUnsynced(0);
    const current = accountRef.current;
    if (!current) return;
    endSession(current);
    // Before clearing, or the clear would be recorded as deleting everything
    // and sent to the account.
    accountRef.current = null;
    setAccount(null);
    setPending(emptyPending());
    store(CURSOR_KEY, null);
    store(SYNCED_AT_KEY, null);
    setSyncedAt(null);
    setError(null);
    setStatus("off");
    clear();
  }, [clear]);

  /** Sends anything still pending, then signs out; asks first if it can't. */
  const signOut = useCallback(async () => {
    if (!accountRef.current) return;
    setSigningOut(true);
    const giveUp = Date.now() + SIGN_OUT_WAIT;
    // Two rounds: one already in flight may have started before the last change.
    for (let round = 0; round < 2 && accountRef.current && !isEmpty(pending.current); round++) {
      const wait = new Promise<void>((resolve) => window.setTimeout(resolve, Math.max(0, giveUp - Date.now())));
      await Promise.race([running.current ?? sync(), wait]);
    }
    setSigningOut(false);
    const { trips, sightings } = pending.current;
    const left = Object.keys(trips).length + Object.keys(sightings).length;
    if (left) setUnsynced(left);
    else finishSignOut();
  }, [sync, finishSignOut]);

  const staySignedIn = useCallback(() => setUnsynced(0), []);

  return {
    account,
    status,
    error,
    syncedAt,
    returning,
    signingOut,
    unsynced,
    signIn,
    signOut,
    signOutAnyway: finishSignOut,
    staySignedIn,
    syncNow: sync,
  };
}
