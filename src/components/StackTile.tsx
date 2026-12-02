import { PinIcon } from "./Icons";
import { PlateFace } from "./PlateFace";
import { StackStatus } from "./StackStatus";
import { statusLabel, type PlateStack } from "../lib/stacks";

interface StackTileProps {
  stack: PlateStack;
  selected: boolean;
  nearby: boolean;
  onSelect: () => void;
}

/**
 * A closed stack in the desktop grid: the top plate with the next two peeking
 * out under it, the state's name and its found mark. Picking it opens the
 * stack in the side panel.
 */
export function StackTile({ stack, selected, nearby, onSelect }: StackTileProps) {
  const behind = stack.plates.slice(1, 3);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`${stack.name}, ${statusLabel(stack).toLowerCase()}, ${stack.total} ${stack.total === 1 ? "plate" : "plates"}`}
      className={`flex flex-col gap-3 rounded-xl border bg-surface p-3 pb-2.5 text-left shadow-card transition-[border-color,box-shadow] ${
        selected ? "border-accent ring-2 ring-accent" : "border-line hover:border-line-2"
      }`}
    >
      <span className="relative block w-full" style={{ paddingBottom: behind.length * 7 }} aria-hidden="true">
        {behind.map((plate, index) => (
          <span
            key={plate.id}
            className="absolute inset-x-0 top-0 block"
            style={{
              zIndex: 2 - index,
              transformOrigin: "50% 100%",
              transform: `translateY(${(index + 1) * 7}px) scale(${1 - (index + 1) * 0.05})`,
            }}
          >
            <PlateFace plate={plate} className="rounded-md" />
          </span>
        ))}
        <span className="relative z-10 block shadow-[0_1px_2px_rgba(15,26,21,.12),0_8px_16px_-12px_rgba(15,26,21,.5)]">
          <PlateFace plate={stack.plates[0]} className="rounded-md" />
        </span>
      </span>
      {/* name and mark on their own lines, so "All found" never squeezes the name */}
      <span className="flex min-w-0 flex-col gap-1.5">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="min-w-0 truncate text-[14.5px] font-bold">{stack.name}</span>
          {nearby && stack.status !== "all" && (
            <span className="shrink-0 text-accent" title="Near you">
              <PinIcon size={13} />
            </span>
          )}
        </span>
        <span className="flex h-6 items-center">
          <StackStatus stack={stack} size="sm" />
        </span>
      </span>
    </button>
  );
}
