import { CloseIcon } from "./Icons";
import { PlateRow } from "./PlateRow";
import type { PlateStack } from "../lib/stacks";
import type { Sighting } from "../hooks/useTrips";
import type { BoardPlate } from "../types";

interface StatePlatesProps {
  stack: PlateStack;
  /** The active trip's name, or null with no trip running. */
  tripName: string | null;
  /** Where the passport stamped a plate: "Spring Break · Mar 14". */
  describeSighting: (sighting: Sighting) => string;
  /** How many of this stack's plates are in the passport. */
  passportFound: number;
  onToggle: (id: number) => void;
  onShowDetail: (plate: BoardPlate) => void;
  onClose?: () => void;
  headingId?: string;
}

/**
 * A state's plates as a list, standard plate first, each with the one button
 * that logs it. On a trip, a plate stamped on an earlier trip says where, and
 * the button still counts it for this one.
 */
export function StatePlates({
  stack,
  tripName,
  describeSighting,
  passportFound,
  onToggle,
  onShowDetail,
  onClose,
  headingId,
}: StatePlatesProps) {
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} className="text-[26px] font-bold leading-tight">
            {stack.name}
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-2">
            {stack.sub ?? `${stack.total} ${stack.total === 1 ? "plate" : "plates"} · standard plate first`}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-3 text-ink transition-colors hover:bg-line-2"
          >
            <CloseIcon size={16} />
          </button>
        )}
      </div>

      <div className={`mt-4 grid gap-2 ${tripName ? "grid-cols-2" : "grid-cols-1"}`}>
        {tripName && (
          <div className="min-w-0 rounded-2xl border border-trip-line bg-trip-soft px-3 py-2.5">
            <p className="truncate text-[11.5px] font-bold uppercase tracking-[0.05em] text-trip">{tripName}</p>
            <p className="font-display text-xl font-bold tabular-nums">
              {stack.found} <span className="text-[13px] font-medium text-ink-2">of {stack.total}</span>
            </p>
          </div>
        )}
        <div className="rounded-2xl border border-line bg-surface-2 px-3 py-2.5">
          <p className="text-[11.5px] font-bold uppercase tracking-[0.05em] text-ink-2">Passport</p>
          <p className="font-display text-xl font-bold tabular-nums">
            {passportFound} <span className="text-[13px] font-medium text-ink-2">of {stack.total}</span>
          </p>
        </div>
      </div>

      <ul className="mt-4 flex flex-col gap-2.5">
        {stack.plates.map((plate) => (
          <PlateRow
            key={plate.id}
            stack={stack}
            plate={plate}
            onTrip={Boolean(tripName)}
            describeSighting={describeSighting}
            onToggle={onToggle}
            onShowDetail={onShowDetail}
          />
        ))}
      </ul>
    </div>
  );
}
