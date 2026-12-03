import { useEffect, useRef } from "react";
import { CheckIcon, CloseIcon, StarIcon } from "./Icons";
import type { BoardPlate } from "../types";

interface StateFoundToastProps {
  plate: BoardPlate;
  /** "Ohio found!", "Ohio: all found!", or the plate's own name. */
  title: string;
  detail: string;
  /** A first for the passport gets the star. */
  fresh?: boolean;
  onUndo: () => void;
  onDismiss: () => void;
}

const DURATION_MS = 3000;

/** Confirms a find and offers a beat to undo a stray tap before it auto-dismisses. */
export function StateFoundToast({ plate, title, detail, fresh = false, onUndo, onDismiss }: StateFoundToastProps) {
  // The parent hands over a fresh onDismiss on every render, and it re-renders
  // often (a toggle, a location fix). Keying the timer on that function restarted
  // it each time, so the toast outlived its bar. Key it on the plate instead, the
  // same as the bar's animation, so both start, and end, together.
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);
  useEffect(() => {
    const timer = window.setTimeout(() => dismiss.current(), DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [plate.id]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-[calc(90px+env(safe-area-inset-bottom))] z-50 lg:bottom-6 sm:inset-x-auto sm:left-1/2 sm:w-full sm:max-w-sm sm:-translate-x-1/2"
    >
      <div className="glass glass-solid relative overflow-hidden rounded-2xl">
        <div className="flex items-center gap-3 p-3.5">
          <span
            className={`flex size-9 shrink-0 items-center justify-center rounded-full border ${
              fresh ? "border-trip-line bg-trip-soft text-trip" : "border-accent-line bg-accent-soft text-accent"
            }`}
          >
            {fresh ? <StarIcon size={16} /> : <CheckIcon size={18} />}
          </span>
          <div className="min-w-0 grow">
            <p className="truncate text-[14.5px] font-bold leading-tight">{title}</p>
            <p className="truncate text-[12px] text-ink-2">{detail}</p>
          </div>
          <button
            type="button"
            onClick={onUndo}
            className="flex h-9 shrink-0 items-center justify-center rounded-lg border border-line-2 bg-transparent px-3 text-[13px] font-semibold transition-colors hover:bg-surface-2"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <CloseIcon size={15} />
          </button>
        </div>
        <div className="h-1 w-full bg-surface-3">
          <div
            key={plate.id}
            className={`h-full origin-left ${fresh ? "bg-trip" : "bg-accent"}`}
            style={{ animation: `toast-timer ${DURATION_MS}ms linear forwards` }}
          />
        </div>
      </div>
    </div>
  );
}
