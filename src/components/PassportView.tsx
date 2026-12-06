import type { ReactNode } from "react";
import { RefreshIcon, StarIcon } from "./Icons";
import type { Board } from "../lib/board";
import type { Sighting } from "../hooks/useTrips";
import type { Plate } from "../types";

interface PassportViewProps {
  board: Board;
  tripCount: number;
  /** The newest firsts: each plate's first sighting, newest first. */
  firsts: Array<{ plate: Plate; sighting: Sighting }>;
  describeSighting: (sighting: Sighting) => string;
  onReset: () => void;
  /** The sign-in and sync card. */
  sync: ReactNode;
}

const RADIUS = 46;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** The plate passport: every plate ever found, whichever trip it came from. */
export function PassportView({ board, tripCount, firsts, describeSighting, onReset, sync }: PassportViewProps) {
  const total = board.plates.length;
  const fraction = total ? board.found / total : 0;
  const { countries } = board;
  const breakdown = [
    { label: "USA", ...countries.us },
    { label: "Canada", ...countries.ca },
    { label: "Mexico", ...countries.mx },
  ].filter((row) => row.total > 0);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-accent">Your plate passport</p>
        <h1 className="mt-1 text-[28px] font-bold leading-tight">Every plate you’ve found</h1>
      </div>

      <section className="flex items-center gap-5 rounded-3xl border border-line bg-surface p-5">
        <div className="relative size-[112px] shrink-0">
          <svg viewBox="0 0 112 112" className="size-full" aria-hidden="true">
            <circle cx="56" cy="56" r={RADIUS} className="fill-none stroke-surface-3" strokeWidth={11} />
            <circle
              cx="56"
              cy="56"
              r={RADIUS}
              className="fill-none stroke-accent"
              strokeWidth={11}
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE * (1 - fraction)}
              style={{ transform: "rotate(-90deg)", transformOrigin: "56px 56px", transition: "stroke-dashoffset .35s ease" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-[30px] font-bold leading-none tabular-nums">{board.found}</span>
            <span className="mt-0.5 text-[12px] font-semibold text-ink-3">of {total || "—"}</span>
          </div>
        </div>
        <dl className="flex flex-col gap-3">
          <div>
            <dd className="font-display text-[22px] font-bold leading-tight tabular-nums">
              {board.places.found}
              <span className="text-[14px] font-medium text-ink-3"> / {board.places.total}</span>
            </dd>
            <dt className="text-[12.5px] text-ink-2">states &amp; provinces</dt>
          </div>
          <div>
            <dd className="font-display text-[22px] font-bold leading-tight tabular-nums">{board.places.complete}</dd>
            <dt className="text-[12.5px] text-ink-2">with every plate found</dt>
          </div>
          <div>
            <dd className="font-display text-[22px] font-bold leading-tight tabular-nums">{tripCount}</dd>
            <dt className="text-[12.5px] text-ink-2">{tripCount === 1 ? "trip" : "trips"}</dt>
          </div>
        </dl>
      </section>

      {sync}

      {breakdown.length > 1 && (
        <dl className="flex flex-col gap-3 rounded-3xl border border-line bg-surface px-5 py-4" aria-label="Passport by country">
          {breakdown.map(({ label, found, total: of }) => (
            <div key={label}>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-[13.5px] font-semibold">{label}</dt>
                <dd className="font-display text-[13px] font-bold tabular-nums">
                  {found}
                  <span className="text-ink-3"> / {of}</span>
                </dd>
              </div>
              <div
                className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3"
                role="progressbar"
                aria-label={`${label}: ${found} of ${of} found`}
                aria-valuemin={0}
                aria-valuemax={of}
                aria-valuenow={found}
              >
                <div className="h-full rounded-full bg-accent" style={{ width: `${of ? (found / of) * 100 : 0}%` }} />
              </div>
            </div>
          ))}
        </dl>
      )}

      <section>
        <h2 className="mb-2 text-[13px] font-semibold text-ink-2">Recent firsts</h2>
        {firsts.length ? (
          <ul className="flex flex-col gap-2">
            {firsts.map(({ plate, sighting }) => (
              <li key={plate.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
                <StarIcon size={15} className="shrink-0 text-trip" />
                <span className="min-w-0 grow">
                  <span className="block truncate text-[14.5px] font-semibold">
                    {plate.state} · {plate.design_name}
                  </span>
                  <span className="block truncate text-[12px] text-ink-2">{describeSighting(sighting)}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-line bg-surface px-4 py-3 text-[14px] text-ink-2">
            Nothing stamped yet. Log a plate on the Play tab, with or without a trip, and it lands here.
          </p>
        )}
      </section>

      <button
        type="button"
        onClick={onReset}
        disabled={board.found === 0 && tripCount === 0}
        className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-danger-line bg-danger-soft text-sm font-semibold text-danger transition-colors hover:border-danger hover:bg-danger hover:text-white disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-danger-line disabled:hover:bg-danger-soft disabled:hover:text-danger"
      >
        <RefreshIcon />
        Reset passport and trips
      </button>
    </div>
  );
}
