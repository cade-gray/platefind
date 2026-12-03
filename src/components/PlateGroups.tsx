import { ChevronRightIcon } from "./Icons";
import { PlateRow } from "./PlateRow";
import { StackStatus } from "./StackStatus";
import type { PlateStack } from "../lib/stacks";
import type { Sighting } from "../hooks/useTrips";
import type { BoardPlate } from "../types";

export interface PlateGroup {
  stack: PlateStack;
  plates: BoardPlate[];
}

interface PlateGroupsProps {
  groups: PlateGroup[];
  onTrip: boolean;
  describeSighting: (sighting: Sighting) => string;
  onToggle: (id: number) => void;
  onShowDetail: (plate: BoardPlate) => void;
  onOpenStack: (stack: PlateStack) => void;
}

/** Plates one by one, under their state's name, for the Plates view of Play. */
export function PlateGroups({ groups, onTrip, describeSighting, onToggle, onShowDetail, onOpenStack }: PlateGroupsProps) {
  return (
    <div className="flex flex-col gap-5">
      {groups.map(({ stack, plates }) => (
        <section
          key={stack.key}
          aria-label={stack.name}
          // hundreds of inline plate SVGs: let the browser skip the ones off screen
          style={{ contentVisibility: "auto", containIntrinsicSize: `auto ${44 + plates.length * 80}px` }}
        >
          <button
            type="button"
            onClick={() => onOpenStack(stack)}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-1 text-left"
          >
            <h3 className="min-w-0 grow truncate text-[17px] font-bold">{stack.name}</h3>
            <StackStatus stack={stack} size="sm" />
            <ChevronRightIcon size={15} className="shrink-0 text-ink-3" />
          </button>
          {/* explicit minmax(0, 1fr) tracks: a bare grid sizes its column to the widest
              row's text, which pushed long plate names off a phone screen */}
          <ul className="mt-1.5 grid grid-cols-1 gap-2 md:grid-cols-2">
            {plates.map((plate) => (
              <PlateRow
                key={plate.id}
                stack={stack}
                plate={plate}
                onTrip={onTrip}
                describeSighting={describeSighting}
                onToggle={onToggle}
                onShowDetail={onShowDetail}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
