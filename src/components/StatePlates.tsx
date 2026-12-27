import { CloseIcon } from "./Icons";
import { PlateRow } from "./PlateRow";
import type { PlateHit } from "../lib/search";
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
  /** The plates the search box found here, listed ahead of the rest. */
  hits: PlateHit[];
  query: string;
  onToggle: (id: number) => void;
  onShowDetail: (plate: BoardPlate) => void;
  onClose?: () => void;
  headingId?: string;
}

/**
 * A state's plates as a list, standard plate first, each with the one button
 * that logs it. On a trip, a plate stamped on an earlier trip says where, and
 * the button still counts it for this one. Opened from a search that matched
 * some of them, those come first: a state can have hundreds.
 */
export function StatePlates({
  stack,
  tripName,
  describeSighting,
  passportFound,
  hits,
  query,
  onToggle,
  onShowDetail,
  onClose,
  headingId,
}: StatePlatesProps) {
  const hitIds = new Set(hits.map((hit) => hit.plate.id));
  const row = (plate: BoardPlate, hit?: PlateHit) => (
    <PlateRow
      key={plate.id}
      stack={stack}
      plate={plate}
      hit={hit}
      onTrip={Boolean(tripName)}
      describeSighting={describeSighting}
      onToggle={onToggle}
      onShowDetail={onShowDetail}
    />
  );
  const rest = stack.plates.filter((plate) => !hitIds.has(plate.id));

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} className="text-[26px] font-bold leading-tight">
            {stack.name}
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-2">
            {stack.sub ?? `${stack.total} ${stack.total === 1 ? "plate" : "plates"}${hits.length ? "" : " · standard plate first"}`}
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

      {hits.length > 0 && (
        <>
          <h3 className="mt-5 text-[13px] font-bold text-ink-2 [overflow-wrap:anywhere]">
            {hits.length} {hits.length === 1 ? "plate matches" : "plates match"} “{query}”
          </h3>
          <ul className="mt-2 flex flex-col gap-2.5">{hits.map((hit) => row(hit.plate, hit))}</ul>
          {rest.length > 0 && <h3 className="mt-6 text-[13px] font-bold text-ink-2">Other plates</h3>}
        </>
      )}
      <ul className={`flex flex-col gap-2.5 ${hits.length ? "mt-2" : "mt-4"}`}>{rest.map((plate) => row(plate))}</ul>
    </div>
  );
}
