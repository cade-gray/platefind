import { CanadaMap } from "./CanadaMap";
import { MexicoMap } from "./MexicoMap";
import { NorthAmericaMap } from "./NorthAmericaMap";
import { UsMap } from "./UsMap";
import type { Board } from "../lib/board";

export type MapView = "all" | "us" | "ca" | "mx";

const MAP_VIEW_LABEL: Record<MapView, string> = { all: "All", us: "USA", ca: "Canada", mx: "Mexico" };

interface BoardMapProps {
  board: Board;
  view: MapView;
  onView: (view: MapView) => void;
  nearbyCodes: Set<string>;
  onSelect: (code: string) => void;
  /** Trip boards colour a passport first in amber. */
  trip: boolean;
  loading: boolean;
}

/** Country tabs, the map, and its legend. Tapping a place opens its plates. */
export function BoardMap({ board, view, onView, nearbyCodes, onSelect, trip, loading }: BoardMapProps) {
  const { countries } = board;
  const multi = countries.ca.total > 0 || countries.mx.total > 0;
  const available = new Set(board.stackByCode.keys());
  const props = {
    found: board.foundCodes,
    complete: board.completeCodes,
    fresh: trip ? board.freshCodes : undefined,
    nearby: nearbyCodes,
    available,
    onSelect,
  };

  return (
    <div>
      {multi && (
        <div
          role="tablist"
          aria-label="Which map to show"
          className="mb-3 flex w-full gap-1 rounded-2xl border border-line bg-surface-2 p-1"
        >
          {(["us", "ca", "mx", "all"] as const)
            .filter((key) => key === "all" || key === "us" || countries[key].total > 0)
            .map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={view === key}
                onClick={() => onView(key)}
                className={`flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-1 text-[13.5px] font-semibold transition-colors ${
                  view === key ? "bg-surface-3 text-ink shadow-sm" : "text-ink-2 hover:text-ink"
                }`}
              >
                {MAP_VIEW_LABEL[key]}
                <span className="hidden font-display text-[12px] font-bold tabular-nums text-ink-3 sm:inline">
                  {countries[key].found}/{countries[key].total}
                </span>
              </button>
            ))}
        </div>
      )}

      {board.plates.length === 0 ? (
        <div className="flex h-64 items-center justify-center text-sm text-ink-3">
          {loading ? "Loading the plate list…" : "No plate list available yet."}
        </div>
      ) : (
        // A fixed-height frame: each country's map is a different shape, so the
        // map fits inside it instead, and the legend and cards below stay put.
        <div
          role="tabpanel"
          aria-label={{ all: "North America", us: "USA", ca: "Canada", mx: "Mexico" }[view]}
          className="h-[300px] sm:h-[420px] lg:h-[480px] [&>svg]:mx-auto [&>svg]:h-full! [&>svg]:max-h-none! [&>svg]:w-full!"
        >
          {view === "mx" && countries.mx.total > 0 ? (
            <MexicoMap {...props} />
          ) : view === "all" && multi ? (
            <NorthAmericaMap {...props} />
          ) : view === "ca" && countries.ca.total > 0 ? (
            <CanadaMap {...props} />
          ) : (
            <UsMap {...props} />
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] font-semibold text-ink-2">
        <Swatch className="bg-accent" label={trip ? "This trip" : "All plates"} />
        {trip ? (
          <Swatch className="bg-trip-fill" label="New to your passport" />
        ) : (
          <Swatch className="hatch-partial" label="Some plates" />
        )}
        <Swatch className="border border-tile-line bg-tile" label="Not yet" />
      </div>
    </div>
  );
}

function Swatch({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`block size-3 rounded ${className}`} />
      {label}
    </span>
  );
}
