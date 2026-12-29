import { CanadaMap } from "./CanadaMap";
import { MexicoMap } from "./MexicoMap";
import { NorthAmericaMap } from "./NorthAmericaMap";
import { PlateLoading } from "./PlateLoading";
import { UsMap } from "./UsMap";
import { shownMapView, type Board, type MapView } from "../lib/board";
import type { PlateProgress } from "../lib/plateProgress";

interface BoardMapProps {
  board: Board;
  view: MapView;
  nearbyCodes: Set<string>;
  onSelect: (code: string) => void;
  /** Trip boards colour a passport first in amber. */
  trip: boolean;
  loading: boolean;
  /** A download in flight: how many plates are in so far. */
  progress: PlateProgress | null;
  /** Fill the height the parent leaves, for the phone's map tab, instead of a fixed one. */
  fill?: boolean;
}

/** The map and its legend. Tapping a place opens its plates. */
export function BoardMap({ board, view, nearbyCodes, onSelect, trip, loading, progress, fill = false }: BoardMapProps) {
  const { countries } = board;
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
    <div className={fill ? "flex grow flex-col" : undefined}>
      {loading ? (
        <div className={`mb-3 ${fill ? "px-4" : ""}`}>
          <PlateLoading progress={progress} />
        </div>
      ) : (
        board.plates.length === 0 && (
          <p className={`mb-3 text-[12.5px] font-semibold text-ink-3 ${fill ? "px-4" : ""}`}>No plate list available yet.</p>
        )
      )}

      {/* The map draws straight away, and each place lights up once its plates
          arrive. Each country's map is a different shape, so the map fits inside
          a frame whose height doesn't depend on it, and what is below stays put.
          Filling, the frame is whatever the screen has left; the map is
          positioned over it so its own size can never make the page scroll. The
          minimum is for screens too short to give it a usable share. */}
      <div
        className={`[&>svg]:mx-auto [&>svg]:h-full! [&>svg]:max-h-none! [&>svg]:w-full! ${
          fill ? "relative min-h-[220px] grow landscape:min-h-[300px] [&>svg]:absolute [&>svg]:inset-0" : "h-[480px]"
        }`}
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

      <div
        className={`mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] font-semibold text-ink-2 ${fill ? "justify-center px-4" : ""}`}
      >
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
