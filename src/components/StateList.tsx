import { ChevronRightIcon, PinIcon, StarIcon } from "./Icons";
import { MatchText } from "./MatchText";
import { StackStatus } from "./StackStatus";
import { clipLead, type RegionMatch } from "../lib/search";
import { statusLabel, type PlateStack } from "../lib/stacks";

interface StateListProps {
  regions: RegionMatch[];
  selectedKey: string | null;
  nearbyCodes: Set<string>;
  onOpen: (stack: PlateStack) => void;
}

/**
 * Every state and province as one short row, so the whole continent fits in a
 * few thumbs of scrolling. A row opens its plates in a sheet (phone) or the
 * side panel (desktop). When a search matched a plate rather than the region,
 * the row says which plate.
 */
export function StateList({ regions, selectedKey, nearbyCodes, onOpen }: StateListProps) {
  return (
    <ul className="grid grid-cols-1 overflow-hidden rounded-3xl border border-line bg-surface md:grid-cols-2">
      {regions.map(({ stack, hits }) => {
        const nearby = stack.plates.some((plate) => plate.code && nearbyCodes.has(plate.code));
        const fresh = stack.plates.some((plate) => plate.found && plate.log.newToPassport);
        const selected = stack.key === selectedKey;
        return (
          <li key={stack.key} className="-mb-px border-b border-line md:odd:border-r">
            <button
              type="button"
              onClick={() => onOpen(stack)}
              aria-current={selected || undefined}
              aria-label={`${stack.name}: ${statusLabel(stack)}${hits.length ? `. Matches ${hits[0].text}${hits.length > 1 ? ` and ${hits.length - 1} more` : ""}` : ""}`}
              className={`flex min-h-[58px] w-full items-center gap-3 px-4 text-left transition-colors hover:bg-surface-2 ${
                selected ? "bg-surface-2" : ""
              }`}
            >
              <span className="flex min-w-0 grow flex-col">
                <span className="flex items-center gap-1.5 truncate text-[15.5px] font-semibold">
                  <span className="truncate">{stack.name}</span>
                  {fresh && <StarIcon size={13} className="shrink-0 text-trip" />}
                  {nearby && <PinIcon size={13} className="shrink-0 text-accent" />}
                </span>
                {hits.length > 0 ? (
                  <span className="flex min-w-0 gap-1.5 text-[12.5px] text-ink-2">
                    <span className="truncate">
                      <MatchText hit={clipLead(hits[0])} />
                    </span>
                    {hits.length > 1 && <span className="shrink-0 text-ink-3">+{hits.length - 1} more</span>}
                  </span>
                ) : (
                  stack.sub && <span className="truncate text-[12px] text-ink-3">{stack.sub}</span>
                )}
              </span>
              <StackStatus stack={stack} size="sm" />
              <ChevronRightIcon size={15} className="shrink-0 text-ink-3" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
