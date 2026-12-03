import { CheckIcon, CloseIcon, PlusIcon, StarIcon } from "./Icons";
import { PlateFace } from "./PlateFace";
import { plateMeta, plateTitle, type PlateStack } from "../lib/stacks";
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
        {stack.plates.map((plate) => {
          const title = plateTitle(stack, plate);
          const { here, inPassport, newToPassport, firstElsewhere } = plate.log;
          // With no trip running the board is the passport: a plate stamped on a
          // trip is found here too, and only that trip can take it back off.
          const locked = !tripName && inPassport && !here;
          const checked = here || locked;

          let note: string;
          let tone = "text-ink-3";
          if (here && newToPassport) {
            note = "New to your passport";
            tone = "text-trip";
          } else if (here) {
            note = firstElsewhere ? `Found · first stamped ${describeSighting(firstElsewhere)}` : "Found";
            tone = "text-accent";
          } else if (firstElsewhere) {
            note = `In your passport · ${describeSighting(firstElsewhere)}`;
            tone = "text-ink-2";
          } else {
            note = plateMeta(stack, plate) || "Not found yet";
          }

          return (
            <li
              key={plate.id}
              className={`flex items-center gap-3 rounded-2xl border p-2.5 ${
                here ? "border-accent-line bg-accent-soft/60" : "border-line bg-surface-2/60"
              }`}
            >
              <button
                type="button"
                onClick={() => onShowDetail(plate)}
                aria-label={`Details for ${stack.name} ${title}`}
                className="w-[104px] shrink-0 overflow-hidden rounded-md"
                style={{ containerType: "inline-size" }}
              >
                <PlateFace plate={plate} className="rounded-md" />
              </button>
              <div className="min-w-0 grow">
                <p className="truncate text-[14.5px] font-bold">{title}</p>
                <p className={`mt-0.5 flex items-center gap-1 text-[12px] font-semibold ${tone}`}>
                  {here && newToPassport && <StarIcon size={12} className="shrink-0" />}
                  <span className="line-clamp-2">{note}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggle(plate.id)}
                disabled={locked}
                aria-pressed={here}
                aria-label={
                  locked
                    ? `${title}: stamped on a trip`
                    : here
                      ? `Unmark ${stack.name} ${title}`
                      : `Mark ${stack.name} ${title} as found${tripName ? " on this trip" : ""}`
                }
                title={locked ? "Stamped on a trip. Open that trip to remove it." : undefined}
                className={`flex size-11 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                  here
                    ? "border-accent bg-accent text-accent-ink"
                    : locked
                      ? "cursor-default border-accent-line bg-transparent text-accent"
                      : "border-line-2 text-ink-2 hover:border-accent hover:text-accent"
                }`}
              >
                {checked ? <CheckIcon size={19} /> : <PlusIcon size={17} />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
