import type { ReactNode } from "react";
import { MapIcon, PassportIcon, PlateIcon, RoadIcon } from "./Icons";

export type Tab = "play" | "map" | "trips" | "passport";

const TABS: Array<{ key: Tab; label: string; icon: (size: number) => ReactNode }> = [
  { key: "play", label: "Play", icon: (size) => <PlateIcon size={size} /> },
  { key: "map", label: "Map", icon: (size) => <MapIcon size={size} /> },
  { key: "trips", label: "Trips", icon: (size) => <RoadIcon size={size} /> },
  { key: "passport", label: "Passport", icon: (size) => <PassportIcon size={size} /> },
];

interface NavProps {
  tab: Tab;
  onTab: (tab: Tab) => void;
}

/** The phone's tab bar: glass, floating over the bottom of the board. */
export function TabBar({ tab, onTab }: NavProps) {
  return (
    <nav
      aria-label="Main"
      className="glass fixed inset-x-4 bottom-[calc(12px+env(safe-area-inset-bottom))] z-30 grid h-[66px] grid-cols-4 rounded-[33px] p-1.5 lg:hidden"
    >
      {TABS.map(({ key, label, icon }) => (
        <button
          key={key}
          type="button"
          onClick={() => onTab(key)}
          aria-current={tab === key ? "page" : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-[27px] text-[11px] transition-colors ${
            tab === key ? "bg-ink/10 font-bold text-ink" : "font-semibold text-ink-2"
          }`}
        >
          <span className={tab === key ? "text-accent" : ""}>{icon(21)}</span>
          {label}
        </button>
      ))}
    </nav>
  );
}

/** The desktop's side menu items. No Map: there the map is on the Play tab. */
export function SideNavItems({ tab, onTab }: NavProps) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {TABS.filter(({ key }) => key !== "map").map(({ key, label, icon }) => (
        <button
          key={key}
          type="button"
          onClick={() => onTab(key)}
          aria-current={tab === key ? "page" : undefined}
          className={`flex h-11 items-center gap-3 rounded-xl px-3 text-[14.5px] font-semibold transition-colors ${
            tab === key ? "bg-surface-3 text-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
          }`}
        >
          <span className={tab === key ? "text-accent" : ""}>{icon(19)}</span>
          {label}
        </button>
      ))}
    </nav>
  );
}
