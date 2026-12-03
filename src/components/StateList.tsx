import { ChevronRightIcon, PinIcon, StarIcon } from "./Icons";
import { StackStatus } from "./StackStatus";
import { statusLabel, type PlateStack } from "../lib/stacks";

interface StateListProps {
  stacks: PlateStack[];
  selectedKey: string | null;
  nearbyCodes: Set<string>;
  onOpen: (stack: PlateStack) => void;
}

/**
 * Every state and province as one short row, so the whole continent fits in a
 * few thumbs of scrolling. A row opens its plates in a sheet (phone) or the
 * side panel (desktop).
 */
export function StateList({ stacks, selectedKey, nearbyCodes, onOpen }: StateListProps) {
  return (
    <ul className="grid grid-cols-1 overflow-hidden rounded-3xl border border-line bg-surface md:grid-cols-2">
      {stacks.map((stack) => {
        const nearby = stack.plates.some((plate) => plate.code && nearbyCodes.has(plate.code));
        const fresh = stack.plates.some((plate) => plate.found && plate.log.newToPassport);
        const selected = stack.key === selectedKey;
        return (
          <li key={stack.key} className="-mb-px border-b border-line md:odd:border-r">
            <button
              type="button"
              onClick={() => onOpen(stack)}
              aria-current={selected || undefined}
              aria-label={`${stack.name}: ${statusLabel(stack)}`}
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
                {stack.sub && <span className="truncate text-[12px] text-ink-3">{stack.sub}</span>}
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
