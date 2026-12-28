import { CheckIcon, PlusIcon, StarIcon } from "./Icons";
import { MatchText } from "./MatchText";
import { PlateFace } from "./PlateFace";
import type { PlateHit } from "../lib/search";
import { plateMeta, plateOwner, plateTitle, type PlateStack } from "../lib/stacks";
import type { Sighting } from "../hooks/useTrips";
import type { BoardPlate } from "../types";

interface PlateRowProps {
  stack: PlateStack;
  plate: BoardPlate;
  /** A trip is running, so the button logs the plate on it. */
  onTrip: boolean;
  /** Where the passport stamped a plate: "Spring Break · Mar 14". */
  describeSighting: (sighting: Sighting) => string;
  onToggle: (id: number) => void;
  onShowDetail: (plate: BoardPlate) => void;
  /** Listed under its category's heading, which then needn't be repeated. */
  sectioned?: boolean;
  /** Why a search found this plate, when it did. */
  hit?: PlateHit;
}

/**
 * One plate with the button that logs it. On a trip, a plate stamped on an
 * earlier trip says where, and the button still counts it for this one.
 */
export function PlateRow({ stack, plate, onTrip, describeSighting, onToggle, onShowDetail, sectioned, hit }: PlateRowProps) {
  const title = plateTitle(stack, plate);
  const owner = plateOwner(stack, plate);
  const fullName = title === owner ? title : `${owner} ${title}`;
  const { here, inPassport, newToPassport, firstElsewhere } = plate.log;
  // With no trip running the board is the passport: a plate stamped on a
  // trip is found here too, and only that trip can take it back off.
  const locked = !onTrip && inPassport && !here;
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
    note = plateMeta(stack, plate, sectioned) || "Not found yet";
  }

  return (
    <li
      className={`flex min-w-0 items-center gap-3 rounded-2xl border p-2.5 ${
        here ? "border-accent-line bg-accent-soft/60" : "border-line bg-surface-2/60"
      }`}
    >
      <button
        type="button"
        onClick={() => onShowDetail(plate)}
        aria-label={`Details for ${fullName}`}
        className="w-[104px] shrink-0 overflow-hidden rounded-md"
        style={{ containerType: "inline-size" }}
      >
        <PlateFace plate={plate} className="rounded-md" />
      </button>
      <div className="min-w-0 grow">
        <p className="text-[14.5px] font-bold leading-snug [overflow-wrap:anywhere]">
          {hit?.text === title ? <MatchText hit={hit} /> : title}
        </p>
        {/* A match on the issuer's name is already in the line below. */}
        {hit && hit.text !== title && hit.text !== owner && (
          <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-ink-2 [overflow-wrap:anywhere]">
            <MatchText hit={hit} />
          </p>
        )}
        <p className={`mt-0.5 flex items-center gap-1 text-[12px] font-semibold ${tone}`}>
          {here && newToPassport && <StarIcon size={12} className="shrink-0" />}
          <span className="[overflow-wrap:anywhere]">{note}</span>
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
              ? `Unmark ${fullName}`
              : `Mark ${fullName} as found${onTrip ? " on this trip" : ""}`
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
}
