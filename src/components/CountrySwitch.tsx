import type { Board, MapView } from "../lib/board";
import { COUNTRY_LABEL } from "../lib/board";

interface CountrySwitchProps {
  countries: Board["countries"];
  view: MapView;
  onView: (view: MapView) => void;
}

/**
 * USA, Canada, Mexico or all of them. On a desktop one switch drives both the
 * map and the list; on a phone it belongs to the map tab alone.
 */
export function CountrySwitch({ countries, view, onView }: CountrySwitchProps) {
  if (countries.ca.total === 0 && countries.mx.total === 0) return null;
  return (
    <div
      role="group"
      aria-label="Which country to show"
      className="flex w-full gap-1 rounded-2xl border border-line bg-surface-2 p-1"
    >
      {(["us", "ca", "mx", "all"] as const)
        .filter((key) => key === "all" || key === "us" || countries[key].total > 0)
        .map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={view === key}
            onClick={() => onView(key)}
            className={`flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-1 text-[13.5px] font-semibold transition-colors ${
              view === key ? "bg-surface-3 text-ink shadow-sm" : "text-ink-2 hover:text-ink"
            }`}
          >
            {COUNTRY_LABEL[key]}
            <span className="hidden font-display text-[12px] font-bold tabular-nums text-ink-3 sm:inline">
              {countries[key].found}/{countries[key].total}
            </span>
          </button>
        ))}
    </div>
  );
}
