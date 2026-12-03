import { CheckIcon, PinIcon } from "./Icons";
import { placeName } from "../data/states";
import type { Nearby } from "../hooks/useNearby";
import type { PlateStack } from "../lib/stacks";

interface NearbyStripProps {
  nearby: Nearby;
  stackFor: (code: string) => PlateStack | undefined;
  onOpenStack: (stack: PlateStack) => void;
}

const HINT = "text-[13px] leading-relaxed text-ink-2";

/**
 * The places whose plates you are actually likely to see: the state or
 * province you are in and everything bordering it, unfinished ones first.
 * Location comes from the device, so this works with no signal.
 */
export function NearbyStrip({ nearby, stackFor, onOpenStack }: NearbyStripProps) {
  if (nearby.status === "unsupported") return null;

  const label = (
    <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-2">
      <PinIcon size={14} className="text-accent" />
      {nearby.status === "ready" && nearby.code ? `Near you · ${placeName(nearby.code)}` : "Near you"}
    </span>
  );

  if (nearby.status === "idle" || nearby.status === "error") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        {label}
        <button
          type="button"
          onClick={nearby.request}
          className="flex h-11 items-center gap-2 rounded-full border border-line-2 px-4 text-[13.5px] font-semibold transition-colors hover:bg-surface-2"
        >
          <PinIcon size={15} />
          {nearby.status === "error" ? "Try location again" : "Use my location"}
        </button>
      </div>
    );
  }

  if (nearby.status !== "ready" || !nearby.code) {
    const text = {
      locating: "Finding you…",
      denied: "Location is off for this site. Turn it on in your browser settings to see what's around you.",
      outside: "You're off the map: nothing in the US, Canada or Mexico is near here.",
    }[nearby.status as "locating" | "denied" | "outside"];
    return (
      <div>
        {label}
        <p className={`mt-1 ${HINT}`}>{text}</p>
      </div>
    );
  }

  const entries = nearby.codes
    .map((code) => ({ code, stack: stackFor(code) }))
    .filter((entry): entry is { code: string; stack: PlateStack } => Boolean(entry.stack))
    .sort(
      (a, b) =>
        Number(a.code !== nearby.code) - Number(b.code !== nearby.code) ||
        Number(a.stack.status === "all") - Number(b.stack.status === "all") ||
        a.code.localeCompare(b.code),
    );

  return (
    <div>
      {label}
      <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {entries.map(({ code, stack }) => (
          <button
            key={code}
            type="button"
            onClick={() => onOpenStack(stack)}
            aria-label={`Open ${placeName(code)}: ${stack.found} of ${stack.total} plates found`}
            className={`flex h-11 shrink-0 items-center gap-2 rounded-2xl border px-3.5 text-[14px] font-semibold transition-colors ${
              stack.status === "all"
                ? "border-accent bg-accent text-accent-ink"
                : stack.status === "some"
                  ? "border-accent-line bg-accent-soft text-ink hover:border-accent"
                  : "border-line-2 bg-surface-2 text-ink hover:border-accent"
            }`}
          >
            {stack.status === "all" && <CheckIcon size={14} />}
            {placeName(code)}
            {stack.status !== "all" && (
              <span
                className={`font-display text-[12px] font-bold tabular-nums ${
                  stack.status === "some" ? "text-accent" : "text-ink-3"
                }`}
              >
                {stack.found}/{stack.total}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
