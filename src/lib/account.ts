/*
 * Signing in to sync. PlateFind has no accounts of its own: it signs in at
 * login.cadegray.dev, the shared sign-in for Cade's apps, and gets back a
 * bearer token for this device.
 *
 * platefind.app is not under cadegray.dev, so it can't share that site's
 * cookie. Instead it uses the authorization code flow with PKCE:
 *
 *   1. startSignIn() keeps a random verifier and state in sessionStorage and
 *      goes to the login page with a challenge derived from the verifier.
 *   2. After sign-in the login page sends the visitor back here with ?code=
 *      and the same ?state=.
 *   3. finishSignIn() trades the code and verifier for a token.
 *
 * The token lives in localStorage with the rest of the app's data. Signing
 * out forgets it and asks the auth API to delete it.
 */

export const LOGIN_URL = (import.meta.env.VITE_LOGIN_URL ?? "https://login.cadegray.dev").replace(/\/+$/, "");
export const AUTH_API_URL = (import.meta.env.VITE_AUTH_API_URL ?? "https://admin-api.cadegray.dev").replace(/\/+$/, "");

const ACCOUNT_KEY = "platefind:account";
const PENDING_KEY = "platefind:signIn";

export interface Account {
  id: number;
  username: string;
  token: string;
}

function isAccount(value: unknown): value is Account {
  const a = value as Account;
  return typeof a?.id === "number" && typeof a.username === "string" && typeof a.token === "string";
}

export function readAccount(): Account | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(ACCOUNT_KEY) ?? "null");
    return isAccount(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function saveAccount(account: Account | null) {
  try {
    if (account) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
    else localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    // storage disabled: the account lasts for this visit only
  }
}

/** Where the login page sends the visitor back to. Must match on both legs. */
function redirectUri() {
  return `${window.location.origin}/`;
}

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function randomString() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function challengeFor(verifier: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

/** Leaves for the login page. */
export async function startSignIn() {
  const verifier = randomString();
  const state = randomString();
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({ verifier, state }));

  const url = new URL(LOGIN_URL);
  url.searchParams.set("redirect_uri", redirectUri());
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", await challengeFor(verifier));
  url.searchParams.set("code_challenge_method", "S256");
  window.location.assign(url.href);
}

let finishing: Promise<Account | null> | null = null;

/**
 * Completes a sign-in if this page load is the return from the login page,
 * and otherwise resolves null. Safe to call more than once: every caller gets
 * the one exchange (a code works once).
 */
export function finishSignIn(): Promise<Account | null> {
  finishing ??= exchange();
  return finishing;
}

async function exchange(): Promise<Account | null> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  const state = params.get("state");
  if (!code) return null;

  // Take the code out of the address bar now, so a reload or a shared link
  // never tries it again.
  params.delete("code");
  params.delete("state");
  const rest = params.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);

  let pending: { verifier: string; state: string } | null = null;
  try {
    pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? "null");
  } catch {
    pending = null;
  }
  sessionStorage.removeItem(PENDING_KEY);
  // A state that doesn't match is a sign-in this tab never started.
  if (!pending || pending.state !== state) throw new Error("That sign-in link didn't come from this device. Try signing in again.");

  let response: Response;
  try {
    response = await fetch(`${AUTH_API_URL}/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, code_verifier: pending.verifier, redirect_uri: redirectUri() }),
    });
  } catch {
    throw new Error("Couldn't reach the sign-in service. Try again when you have signal.");
  }
  if (!response.ok) throw new Error("Sign-in didn't go through. Try again.");

  const body = await response.json();
  const account = { id: body?.id, username: body?.username, token: body?.token };
  if (!isAccount(account)) throw new Error("Sign-in didn't go through. Try again.");
  saveAccount(account);
  return account;
}

/** Forgets the account on this device. useSync clears its plates. */
export function signOut(account: Account) {
  saveAccount(null);
  // Best effort: an unreachable auth API still leaves this device signed out.
  fetch(`${AUTH_API_URL}/logout`, {
    method: "POST",
    headers: { Authorization: `Bearer ${account.token}` },
  }).catch(() => {});
}

/** Called when the sync API rejects the token: it was signed out elsewhere. */
export function forgetAccount() {
  saveAccount(null);
}
