import { CanadaMap } from "./CanadaMap";
import { MexicoMap } from "./MexicoMap";
import { NorthAmericaMap } from "./NorthAmericaMap";
import { UsMap } from "./UsMap";
import { shownMapView, type Board, type MapView } from "../lib/board";
import type { PlateProgress } from "../hooks/usePlates";

export type { MapView };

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
  /** A first load in flight: how many plates are in so far. */
  progress: PlateProgress | null;
}

/** A thin bar over the map while the plate list streams in on a first load. */
function PlateLoadBar({ progress }: { progress: PlateProgress | null }) {
  const loaded = progress?.loaded ?? 0;
  const total = progress?.total ?? null;
  const share = total ? Math.min(1, loaded / total) : null;
  const label =
    loaded === 0
      ? "Loading the plate list…"
      : total
        ? `Loading plates · ${loaded.toLocaleString()} of ${total.toLocaleString()}`
        : `Loading plates · ${loaded.toLocaleString()} so far`;

  return (
    <div className="mb-3" role="status" aria-live="polite">
      <div className="mb-1.5 text-[12.5px] font-semibold tabular-nums text-ink-2">{label}</div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-label="Plates loaded"
        aria-valuemin={0}
        aria-valuemax={total ?? undefined}
        aria-valuenow={total ? loaded : undefined}
      >
        {share === null ? (
          <div className="h-full w-1/3 rounded-full bg-accent animate-[plate-load_1.2s_ease-in-out_infinite]" />
        ) : (
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-200"
            style={{ width: `${Math.max(2, share * 100)}%` }}
          />
        )}
      </div>
    </div>
  );
}

/** Country tabs, the map, and its legend. Tapping a place opens its plates. */
export function BoardMap({ board, view, onView, nearbyCodes, onSelect, trip, loading, progress }: BoardMapProps) {
  const { countries } = board;
  const multi = countries.ca.total > 0 || countries.mx.total > 0;
  const shown = shownMapView(view, countries);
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

      {loading ? (
        <PlateLoadBar progress={progress} />
      ) : (
        board.plates.length === 0 && (
          <p className="mb-3 text-[12.5px] font-semibold text-ink-3">No plate list available yet.</p>
        )
      )}

      {/* The map draws straight away, and each place lights up once its plates
          arrive. A fixed-height frame: each country's map is a different shape,
          so the map fits inside it, and the legend and cards below stay put. */}
      <div
        role="tabpanel"
        aria-label={{ all: "North America", us: "USA", ca: "Canada", mx: "Mexico" }[shown]}
        className="h-[300px] sm:h-[420px] lg:h-[480px] [&>svg]:mx-auto [&>svg]:h-full! [&>svg]:max-h-none! [&>svg]:w-full!"
      >
        {shown === "mx" ? (
          <MexicoMap {...props} />
        ) : shown === "all" ? (
          <NorthAmericaMap {...props} />
        ) : shown === "ca" ? (
          <CanadaMap {...props} />
        ) : (
          <UsMap {...props} />
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] font-semibold text-ink-2">
        {/* Trip boards stripe and fill places the same way as the passport, so
            both keys list every kind; a trip adds its passport firsts. */}
        <Swatch className="bg-accent" label="All plates" />
        <Swatch className="hatch-partial" label="Some plates" />
        {trip && <Swatch className="bg-trip-fill" label="New to your passport" />}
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
