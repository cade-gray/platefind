import { NearbyPanel } from "./NearbyPanel";
import { CheckIcon, RefreshIcon } from "./Icons";
import type { Nearby } from "../hooks/useNearby";
import type { PlateStack } from "../lib/stacks";
import type { BoardPlate } from "../types";

export interface TripCount {
  label: string;
  found: number;
  total: number;
}

interface ProgressPanelProps {
  /** Plates found, across every stack. */
  found: number;
  total: number;
  /** States (and provinces) with at least one plate found, and with every plate found. */
  places: { found: number; complete: number; total: number; label: string };
  /** Per-region tallies; empty while the list only holds one country. */
  breakdown: TripCount[];
  lastFound: BoardPlate | null;
  nearby: Nearby;
  stackFor: (code: string) => PlateStack | undefined;
  onOpenStack: (stack: PlateStack) => void;
  onReset: () => void;
}

const RADIUS = 70;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function ProgressPanel({
  found,
  total,
  places,
  breakdown,
  lastFound,
  nearby,
  stackFor,
  onOpenStack,
  onReset,
}: ProgressPanelProps) {
  const fraction = total > 0 ? found / total : 0;

  return (
    <div className="flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
      <p className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-ink-3">Plates found</p>

      <div className="relative mx-auto my-4 size-[168px]">
        <svg viewBox="0 0 168 168" className="size-full" aria-hidden="true">
          <circle cx="84" cy="84" r={RADIUS} className="fill-none stroke-surface-3" strokeWidth={14} />
          <circle
            cx="84"
            cy="84"
            r={RADIUS}
            className="fill-none stroke-accent"
            strokeWidth={14}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - fraction)}
            style={{ transform: "rotate(-90deg)", transformOrigin: "84px 84px", transition: "stroke-dashoffset .35s ease" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-[46px] font-bold leading-none">{found}</span>
          <span className="mt-0.5 text-[13px] font-semibold text-ink-3">of {total || "—"}</span>
        </div>
      </div>

      <p className="text-center text-[15.5px] font-semibold">
        {total > 0 && found >= total ? "Every plate found" : `${Math.max(total - found, 0)} plates to go`}
      </p>

      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 px-3.5 py-3">
        <div className="min-w-0">
          <p className="text-[12.5px] font-semibold text-ink-2">{places.label}</p>
          <p className="font-display text-[22px] font-bold leading-tight tabular-nums">
            {places.found}
            <span className="text-[15px] text-ink-3"> / {places.total}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-[12.5px] font-semibold text-ink-2">All found</p>
          <p className="flex items-center justify-end gap-1.5 font-display text-[22px] font-bold leading-tight tabular-nums text-accent">
            <span className="flex size-5 items-center justify-center rounded-full bg-accent text-accent-ink">
              <CheckIcon size={13} />
            </span>
            {places.complete}
          </p>
        </div>
      </div>

      {breakdown.length > 0 && (
        // Stacked rows rather than side-by-side tiles: "North America" needs
        // the width, and rows stay legible down to a 320px phone.
        <dl className="mt-4 flex flex-col gap-2.5" aria-label="Plates found by region">
          {breakdown.map(({ label, found: done, total: of }) => (
            <div key={label}>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-[13px] font-semibold text-ink-2">{label}</dt>
                <dd className="font-display text-[13px] font-bold tabular-nums">
                  {done}
                  <span className="text-ink-3"> / {of}</span>
                </dd>
              </div>
              <div
                className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-3"
                role="progressbar"
                aria-label={`${label}: ${done} of ${of} found`}
                aria-valuemin={0}
                aria-valuemax={of}
                aria-valuenow={done}
              >
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${of > 0 ? (done / of) * 100 : 0}%`, transition: "width .35s ease" }}
                />
              </div>
            </div>
          ))}
        </dl>
      )}

      <div className="my-5 h-px bg-line" />

      <div className="flex items-baseline justify-between">
        <span className="text-[12.5px] font-semibold text-ink-3">Most recent</span>
        <span className="min-w-0 truncate text-right text-sm font-semibold">
          {lastFound ? lastFound.state : "Nothing yet"}
        </span>
      </div>

      <div className="mt-5">
        <NearbyPanel nearby={nearby} stackFor={stackFor} onOpenStack={onOpenStack} />
      </div>

      <div className="grow" />

      <button
        type="button"
        onClick={onReset}
        disabled={found === 0}
        className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-danger-line bg-danger-soft text-sm font-semibold text-danger transition-colors hover:border-danger hover:bg-danger hover:text-white disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-danger-line disabled:hover:bg-danger-soft disabled:hover:text-danger"
      >
        <RefreshIcon />
        Reset progress
      </button>
    </div>
  );
}
