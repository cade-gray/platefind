import { CheckIcon, NoSignalIcon, RefreshIcon, WarningIcon } from "./Icons";
import type { Account } from "../lib/account";
import type { SyncStatus } from "../hooks/useSync";
import { timeAgo } from "../lib/trips";

interface SyncCardProps {
  account: Account | null;
  status: SyncStatus;
  error: string | null;
  syncedAt: number | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
}

/** Sign in to back up and sync the passport, or see how syncing is going. */
export function SyncCard({ account, status, error, syncedAt, onSignIn, onSignOut, onSyncNow }: SyncCardProps) {
  if (!account) {
    return (
      <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
        <div>
          <h2 className="font-display text-[17px] font-bold">Keep your passport safe</h2>
          <p className="mt-1 text-[13.5px] text-ink-2">
            Sign in to back up your trips and passport and keep them the same on every device. Plates you’ve already
            found here come with you.
          </p>
        </div>
        {error && (
          <p role="alert" className="flex items-center gap-2 text-[13px] text-ink-2">
            <WarningIcon size={15} className="shrink-0 text-trip" />
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={onSignIn}
          disabled={status === "signing-in"}
          className="h-11 self-start rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition-opacity disabled:opacity-60"
        >
          {status === "signing-in" ? "Opening sign-in…" : "Sign in to sync"}
        </button>
      </section>
    );
  }

  const line =
    status === "syncing"
      ? "Syncing…"
      : status === "offline"
        ? "Offline · changes sync when you’re back"
        : status === "error"
          ? "Couldn’t sync just now"
          : syncedAt
            ? `Synced ${timeAgo(syncedAt)}`
            : "Synced";
  const Icon = status === "offline" ? NoSignalIcon : status === "error" ? WarningIcon : status === "syncing" ? RefreshIcon : CheckIcon;

  return (
    <section className="flex items-center gap-3 rounded-3xl border border-line bg-surface px-5 py-4">
      <Icon size={18} className={`shrink-0 ${status === "error" ? "text-trip" : "text-accent"}`} />
      <div className="min-w-0 grow">
        <p className="truncate text-[14px] font-semibold">Signed in as {account.username}</p>
        <p className="text-[12.5px] text-ink-2" aria-live="polite">
          {line}
        </p>
      </div>
      {(status === "error" || status === "offline") && (
        <button
          type="button"
          onClick={onSyncNow}
          className="h-9 rounded-lg px-3 text-[13px] font-semibold text-accent hover:bg-surface-2"
        >
          Retry
        </button>
      )}
      <button
        type="button"
        onClick={onSignOut}
        className="h-9 rounded-lg px-3 text-[13px] font-semibold text-ink-2 hover:bg-surface-2 hover:text-ink"
      >
        Sign out
      </button>
    </section>
  );
}
