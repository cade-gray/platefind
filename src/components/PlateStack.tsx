import { useEffect, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { CheckIcon, ChevronDownIcon } from "./Icons";
import { PlateFace } from "./PlateFace";
import { StackStatus } from "./StackStatus";
import { plateMeta, plateTitle, statusLabel, type PlateStack as Stack } from "../lib/stacks";
import type { BoardPlate } from "../types";

interface PlateStackProps {
  stack: Stack;
  open: boolean;
  /** The name row opens and closes the stack. */
  onToggleOpen: () => void;
  onTogglePlate: (id: number) => void;
  /** Tapping a plate's artwork once it is fully in view opens its details. */
  onShowDetail: (plate: BoardPlate) => void;
  /** Rendered as the heading for the stack's name. */
  headingLevel?: "h2" | "h3";
}

/** Height of the strip under each plate: its name, rank and found check. */
const BAND = 56;
/** How far each plate behind the top one peeks out while the stack is closed. */
const PEEK = 9;
/** Plates drawn while closed: the top one and the two peeking out under it. */
const CLOSED_COUNT = 3;
const EASE = "cubic-bezier(.2,.8,.2,1)";
const DURATION = 420;

/**
 * A state's plates as a stack of cards, standard plate on top.
 *
 * Closed, the plates behind the top one peek out under its bottom edge. Open,
 * they fan out downward so each shows only its strip: name, rank and the check
 * to mark it found. Hovering a card (mouse), tapping its name or tabbing to it
 * slides every card below it down by one plate height, so that card shows in
 * full without covering anyone else's strip.
 *
 * Sizes come from container query units: the pile is its own inline-size
 * container, so 50cqw is exactly the height of one 2:1 plate at any width.
 */
export function PlateStack({ stack, open, onToggleOpen, onTogglePlate, onShowDetail, headingLevel = "h3" }: PlateStackProps) {
  const n = stack.plates.length;
  // Opening first lays every card out at its closed spot, then spreads them a
  // frame later, so the plates beyond the first three fan out too.
  const [spread, setSpread] = useState(false);
  // Closing keeps every card mounted until the stack has finished folding.
  const [settling, setSettling] = useState(false);
  const [peek, setPeek] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      const frame = requestAnimationFrame(() => setSpread(true));
      return () => cancelAnimationFrame(frame);
    }
    setSpread(false);
    setPeek(null);
    setSettling(true);
    const timer = window.setTimeout(() => setSettling(false), DURATION);
    return () => window.clearTimeout(timer);
  }, [open]);

  const fanned = open && spread;
  const drawn = open || settling ? n : Math.min(n, CLOSED_COUNT);
  const peeking = fanned && peek !== null && peek > 0 ? peek : null;

  const pileHeight = fanned
    ? `calc(50cqw + ${BAND + (n - 1) * BAND}px${peeking !== null ? " + 50cqw" : ""})`
    : `calc(50cqw + ${BAND + Math.min(n - 1, CLOSED_COUNT - 1) * PEEK}px)`;

  const Heading = headingLevel;
  const showPeek = (index: number) => {
    if (fanned) setPeek(index);
  };

  return (
    <div>
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        className="flex min-h-[52px] w-full items-center gap-3 rounded-lg pb-1.5 text-left"
      >
        <span className="flex min-w-0 grow flex-col">
          <Heading className="text-lg font-bold leading-tight">{stack.name}</Heading>
          {stack.sub && <span className="text-[12.5px] font-medium text-ink-2">{stack.sub}</span>}
        </span>
        <StackStatus stack={stack} />
        <span className="sr-only">{statusLabel(stack)}</span>
        <ChevronDownIcon
          className={`shrink-0 text-ink-2 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
          size={18}
        />
      </button>

      <div
        className="relative w-full"
        style={{
          containerType: "inline-size",
          height: pileHeight,
          transition: `height ${DURATION}ms ${EASE}`,
        }}
        onPointerLeave={(event: PointerEvent) => {
          if (event.pointerType === "mouse") setPeek(null);
        }}
      >
        {stack.plates.slice(0, drawn).map((plate, index) => {
          const k = Math.min(index, CLOSED_COUNT - 1);
          const shift = peeking !== null && index >= peeking ? " + 50cqw" : "";
          const style: CSSProperties = {
            zIndex: n - index,
            opacity: fanned || index < CLOSED_COUNT ? 1 : 0,
            transformOrigin: "50% 100%",
            transform: fanned
              ? `translateY(calc(${index * BAND}px${shift}))`
              : `translateY(${k * PEEK}px) scale(${1 - k * 0.05})`,
            transition: `transform ${DURATION}ms ${EASE} ${fanned && peek === null ? Math.min(index, 12) * 22 : 0}ms, opacity .3s ease`,
          };
          const title = plateTitle(stack, plate);
          const fullyShown = fanned && (index === 0 ? peeking === null : peeking === index);
          return (
            <div
              key={plate.id}
              className="absolute inset-x-0 top-0 overflow-hidden rounded-xl border border-line bg-surface shadow-card"
              style={style}
              onPointerEnter={(event: PointerEvent) => {
                if (event.pointerType === "mouse") showPeek(index);
              }}
            >
              <button
                type="button"
                tabIndex={fullyShown ? 0 : -1}
                aria-hidden={!fullyShown}
                onClick={() => fullyShown && onShowDetail(plate)}
                aria-label={`Details for ${stack.name} ${title}`}
                className="block w-full p-1.5 pb-0"
              >
                <PlateFace plate={plate} className="rounded-lg" />
              </button>
              {/* card = 1px border + 6px padding + plate (50cqw - 6px) + strip + 1px border,
                  so the strip is BAND - 2 and each fanned card shows exactly BAND */}
              <div className="flex items-center gap-2.5 pl-3.5 pr-1.5" style={{ height: BAND - 2 }}>
                <button
                  type="button"
                  tabIndex={fanned ? 0 : -1}
                  onClick={() => (fanned ? showPeek(peek === index && index > 0 ? 0 : index) : onToggleOpen())}
                  onFocus={() => showPeek(index)}
                  aria-expanded={fullyShown}
                  aria-label={`Show the whole ${stack.name} ${title} plate`}
                  className="flex min-w-0 grow flex-col items-start self-stretch justify-center text-left"
                >
                  <span className="w-full truncate text-[14.5px] font-bold">{title}</span>
                  <span className="w-full truncate text-[11.5px] font-semibold text-ink-2">{plateMeta(stack, plate)}</span>
                </button>
                <button
                  type="button"
                  tabIndex={fanned || index === 0 ? 0 : -1}
                  onClick={() => onTogglePlate(plate.id)}
                  aria-pressed={plate.found}
                  aria-label={`${plate.found ? "Unmark" : "Mark"} ${stack.name} ${title}${plate.found ? "" : " as found"}`}
                  className={`flex size-11 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                    plate.found
                      ? "border-accent bg-accent text-accent-ink"
                      : "border-line-2 bg-surface text-transparent hover:border-accent"
                  }`}
                >
                  <CheckIcon size={19} />
                </button>
              </div>
            </div>
          );
        })}

        {!open && (
          <button
            type="button"
            onClick={onToggleOpen}
            aria-label={`Open ${stack.name}, ${n} ${n === 1 ? "plate" : "plates"}`}
            className="absolute inset-x-0 top-0 rounded-xl"
            // leave the top card's check reachable so a single-plate state can
            // still be marked without opening it
            style={{ zIndex: n + 1, height: "50cqw" }}
          />
        )}
      </div>
    </div>
  );
}
