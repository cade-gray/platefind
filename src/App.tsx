import { useEffect, useMemo, useRef, useState } from "react";
import { ConfirmReset } from "./components/ConfirmReset";
import { ConnectionBanner, ConnectionChip } from "./components/ConnectionChip";
import { HeadlightToggle } from "./components/HeadlightToggle";
import { HowToPlay } from "./components/HowToPlay";
import { InfoIcon, SearchIcon, CloseIcon } from "./components/Icons";
import { PlateDetail } from "./components/PlateDetail";
import { PlateStack } from "./components/PlateStack";
import { PlateMark } from "./components/PlateMark";
import { ProgressPanel } from "./components/ProgressPanel";
import { StackTile } from "./components/StackTile";
import { StateFoundToast } from "./components/StateFoundToast";
import { CanadaMap } from "./components/CanadaMap";
import { MexicoMap } from "./components/MexicoMap";
import { NorthAmericaMap } from "./components/NorthAmericaMap";
import { UsMap } from "./components/UsMap";
import { codeForState, countryOf, plateColors, plateEdge } from "./data/states";
import { savedAtLabel } from "./lib/savedAt";
import { searchRank } from "./lib/searchRank";
import { buildStacks, plateTitle, type PlateStack as Stack } from "./lib/stacks";
import { useFoundPlates } from "./hooks/useFoundPlates";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { useNearby } from "./hooks/useNearby";
import { usePlates } from "./hooks/usePlates";
import { useTheme } from "./hooks/useTheme";
import type { BoardPlate } from "./types";

type Filter = "all" | "found" | "missing" | "nearby";
type MapView = "all" | "us" | "ca" | "mx";

const MAP_VIEW_LABEL: Record<MapView, string> = { all: "All", us: "USA", ca: "Canada", mx: "Mexico" };

/** Whether any plate in a stack belongs to a place near you. */
function stackIsNearby(stack: Stack, nearbyCodes: Set<string>) {
  return stack.plates.some((plate) => plate.code && nearbyCodes.has(plate.code));
}

/**
 * On the Found tab a stack holds only the plates you've found. Its found,
 * total and status still describe the whole stack, so its mark keeps reading
 * "2 of 6 found". A stack with nothing found keeps all its plates; the filter
 * drops it from the list, and this keeps an open one from going empty when
 * its last plate is unmarked.
 */
function onlyFound(stack: Stack): Stack {
  const plates = stack.plates.filter((plate) => plate.found);
  return plates.length ? { ...stack, plates } : stack;
}

/**
 * Apply the Found/Missing/Nearby chip and the search box to the stacks.
 * Found means at least one plate in the stack is found; Missing means at least
 * one is still out there. A stack matches a search when any of its plates do.
 */
function searchAndFilter(stacks: Stack[], filter: Filter, nearbyCodes: Set<string>, query: string) {
  const needle = query.trim().toLowerCase();
  const inFilter = stacks
    .filter((stack) => {
      if (filter === "found" && stack.status === "none") return false;
      if (filter === "missing" && stack.status === "all") return false;
      if (filter === "nearby" && !stackIsNearby(stack, nearbyCodes)) return false;
      return true;
    })
    .map((stack) => (filter === "found" ? onlyFound(stack) : stack));
  if (!needle) return inFilter;
  // Rank matches so state names win over slogans and descriptions; the sort
  // is stable, so stacks in the same tier keep their alphabetical order.
  return inFilter
    .map((stack) => {
      const ranks = stack.plates.map((plate) => searchRank(plate, needle)).filter((rank) => rank !== null);
      if (stack.name.toLowerCase().includes(needle)) ranks.push(stack.name.toLowerCase().startsWith(needle) ? 1 : 3);
      return { stack, rank: ranks.length ? Math.min(...(ranks as number[])) : null };
    })
    .filter(({ rank }) => rank !== null)
    .sort((a, b) => (a.rank as number) - (b.rank as number))
    .map(({ stack }) => stack);
}

export default function App() {
  const { theme, toggle: toggleTheme } = useTheme();
  const { plates, savedAt, status, refresh } = usePlates();
  const { found, lastFoundId, toggle, reset } = useFoundPlates();
  const nearby = useNearby();

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [detailId, setDetailId] = useState<number | null>(null);
  const [showHow, setShowHow] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [mapView, setMapView] = useState<MapView>("all");
  const [justFoundId, setJustFoundId] = useState<number | null>(null);
  /** The open stack: fanned out in the list on a phone, in the side panel on a desktop. */
  const [openKey, setOpenKey] = useState<string | null>(null);
  const wide = useMediaQuery("(min-width: 1024px)");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    document.title = "PlateFind — find a plate from all of North America";
  }, []);

  const board = useMemo<BoardPlate[]>(() => {
    return plates
      .map((plate) => {
        const code = codeForState(plate.state);
        const colors = plateColors(code);
        return { ...plate, code, ...colors, edge: plateEdge(colors.face), found: found.has(plate.id) };
      })
      .sort((a, b) => a.state.localeCompare(b.state));
  }, [plates, found]);

  const stacks = useMemo(() => buildStacks(board), [board]);

  /** Map code -> the stack it opens. D.C. opens the Other U.S. stack it sits on top of. */
  const stackByCode = useMemo(() => {
    const map = new Map<string, Stack>();
    for (const stack of stacks) for (const plate of stack.plates) if (plate.code) map.set(plate.code, stack);
    return map;
  }, [stacks]);

  // The map shades a place by its own plates: some found, or every one found.
  const { foundCodes, completeCodes } = useMemo(() => {
    const total = new Map<string, number>();
    const spotted = new Map<string, number>();
    for (const plate of board) {
      if (!plate.code) continue;
      total.set(plate.code, (total.get(plate.code) ?? 0) + 1);
      if (plate.found) spotted.set(plate.code, (spotted.get(plate.code) ?? 0) + 1);
    }
    return {
      foundCodes: new Set(spotted.keys()),
      completeCodes: new Set([...spotted].filter(([code, count]) => count === total.get(code)).map(([code]) => code)),
    };
  }, [board]);
  const availableCodes = useMemo(() => new Set(stackByCode.keys()), [stackByCode]);
  const nearbyCodes = useMemo(() => new Set(nearby.codes), [nearby.codes]);

  const foundCount = board.filter((plate) => plate.found).length;
  // States (and provinces) found: every stack but Other U.S., whose issuers
  // are not states. D.C. and the rest still count toward plates found.
  const placeStacks = stacks.filter((stack) => !stack.misc);
  const places = {
    found: placeStacks.filter((stack) => stack.status !== "none").length,
    complete: placeStacks.filter((stack) => stack.status === "all").length,
    total: placeStacks.length,
    label: placeStacks.some((stack) => stack.country !== "us") ? "States & provinces found" : "States found",
  };
  const lastFound = board.find((plate) => plate.id === lastFoundId) ?? null;
  // re-read from the board so the dialog's found state stays live while it is open
  const detail = board.find((plate) => plate.id === detailId) ?? null;
  const justFound = board.find((plate) => plate.id === justFoundId) ?? null;

  // Follow the border: on a single-country view, crossing into Canada or Mexico
  // shows that country's map, and crossing back shows the US. The combined view
  // already shows all three, so it is left alone. Only reacts to a *change* of place, so a view
  // you picked yourself is never overridden while you sit still.
  useEffect(() => {
    if (!nearby.code) return;
    const here: MapView = countryOf(nearby.code);
    setMapView((view) => (view === "all" ? view : here));
  }, [nearby.code]);

  const countryCounts = useMemo(() => {
    const counts = {
      all: { found: 0, total: 0 },
      us: { found: 0, total: 0 },
      ca: { found: 0, total: 0 },
      mx: { found: 0, total: 0 },
    };
    for (const plate of board) {
      for (const bucket of [counts.all, counts[countryOf(plate.code)]]) {
        bucket.total += 1;
        if (plate.found) bucket.found += 1;
      }
    }
    return counts;
  }, [board]);

  // The "Nearby" filter only makes sense once we actually know where you are.
  const nearbyReady = nearby.status === "ready" && nearbyCodes.size > 0;
  useEffect(() => {
    if (filter === "nearby" && !nearbyReady) setFilter("all");
  }, [filter, nearbyReady]);

  // The map tab scopes the list too: picking USA, Canada or Mexico narrows the
  // plates below (and their counts) to that country; All leaves everything in.
  const scoped = useMemo(
    () => (mapView === "all" ? stacks : stacks.filter((stack) => stack.country === mapView)),
    [stacks, mapView],
  );
  const scopedFound = scoped.filter((stack) => stack.status !== "none").length;
  const scopedMissing = scoped.filter((stack) => stack.status !== "all").length;
  const scopedNearby = scoped.filter((stack) => stackIsNearby(stack, nearbyCodes)).length;

  const visible = useMemo(() => searchAndFilter(scoped, filter, nearbyCodes, query), [scoped, filter, nearbyCodes, query]);
  // When a search comes up empty in one country, say whether the other tabs have it
  const elsewhere = useMemo(
    () =>
      mapView !== "all" && query.trim() && visible.length === 0
        ? searchAndFilter(stacks, filter, nearbyCodes, query).length
        : 0,
    [stacks, filter, mapView, nearbyCodes, query, visible.length],
  );

  const fullOpenStack = stacks.find((stack) => stack.key === openKey) ?? null;
  const openStack = fullOpenStack && filter === "found" ? onlyFound(fullOpenStack) : fullOpenStack;

  // Only a fresh find gets the confirmation toast — unmarking one (whether by
  // tapping it again or hitting Undo) shouldn't pop up anything of its own.
  const handleToggle = (id: number) => {
    const wasFound = found.has(id);
    toggle(id);
    setJustFoundId(wasFound ? null : id);
  };

  /** Open a stack from the map or the Nearby chips, and bring it into view. */
  const showStack = (stack: Stack) => {
    setOpenKey(stack.key);
    // a stack hidden by the search box or a chip can't be scrolled to
    if (!visible.some((item) => item.key === stack.key)) {
      setQuery("");
      setFilter("all");
      if (mapView !== "all" && stack.country !== mapView) setMapView("all");
    }
    requestAnimationFrame(() => {
      const target = wide ? panelRef.current : document.getElementById(`stack-${stack.key}`);
      target?.scrollIntoView({ behavior: "smooth", block: wide ? "nearest" : "start" });
    });
  };

  const showStackByCode = (code: string) => {
    const stack = stackByCode.get(code);
    if (stack) showStack(stack);
  };

  const filters: Array<{ key: Filter; label: string }> = [
    { key: "all", label: `${MAP_VIEW_LABEL[mapView]} ${scoped.length}` },
    { key: "found", label: `Found ${scopedFound}` },
    { key: "missing", label: `Missing ${scopedMissing}` },
    ...(nearbyReady ? [{ key: "nearby" as const, label: `Nearby ${scopedNearby}` }] : []),
  ];

  // What the toast says about a fresh find: the state on its first plate, a
  // full stack on its last, and otherwise just the plate.
  const justFoundStack = justFound ? stacks.find((stack) => stack.plates.some((p) => p.id === justFound.id)) : null;
  const toast = justFound && justFoundStack
    ? {
        title:
          justFoundStack.status === "all" && justFoundStack.total > 1
            ? `${justFoundStack.name}: all found!`
            : justFoundStack.found === 1 && !justFoundStack.misc
              ? `${justFoundStack.name} found!`
              : `${plateTitle(justFoundStack, justFound)} found!`,
        detail:
          justFoundStack.misc || justFoundStack.found === 1
            ? justFound.design_name
            : `${justFoundStack.found} of ${justFoundStack.total} in ${justFoundStack.name}`,
      }
    : null;

  return (
    <div className="min-h-screen bg-bg">
      <header className="flex h-20 items-center justify-between gap-3 border-b border-line bg-surface px-4 sm:h-[84px] sm:px-10">
        <PlateMark />

        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="hidden sm:block">
            <ConnectionChip status={status} savedAt={savedAt} onRetry={refresh} />
          </div>
          <button
            type="button"
            onClick={() => setShowHow(true)}
            aria-label="How to play"
            className="flex h-11 items-center justify-center gap-2 rounded-lg border border-line-2 bg-surface px-3 text-sm font-semibold transition-colors hover:bg-surface-2 sm:px-4"
          >
            <InfoIcon />
            <span className="hidden sm:inline">How to play</span>
          </button>
          <HeadlightToggle theme={theme} onToggle={toggleTheme} width={72} height={44} />
        </div>
      </header>

      <ConnectionBanner status={status} savedAt={savedAt} onRetry={refresh} />

      <main className="mx-auto max-w-[1440px] px-4 pb-12 pt-5 sm:px-10 sm:pt-7">
        <div className="sm:hidden">
          <ConnectionChip status={status} savedAt={savedAt} onRetry={refresh} />
        </div>

        <div className="mt-4 grid gap-5 sm:mt-0 lg:grid-cols-[320px_minmax(0,1fr)]">
          <ProgressPanel
            found={foundCount}
            total={board.length}
            places={places}
            breakdown={
              countryCounts.ca.total > 0 || countryCounts.mx.total > 0
                ? [
                    { label: "North America", ...countryCounts.all },
                    { label: "USA", ...countryCounts.us },
                    ...(countryCounts.ca.total > 0 ? [{ label: "Canada", ...countryCounts.ca }] : []),
                    ...(countryCounts.mx.total > 0 ? [{ label: "Mexico", ...countryCounts.mx }] : []),
                  ]
                : []
            }
            lastFound={lastFound}
            nearby={nearby}
            stackFor={(code) => stackByCode.get(code)}
            onOpenStack={showStack}
            onReset={() => setShowReset(true)}
          />

          <section className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-6">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
              <div>
                <h2 className="text-xl font-semibold">Map</h2>
                <p className="mt-1 text-[13px] text-ink-3">
                  Tap a state or province to open its stack of plates and check off the ones you spot.
                </p>
              </div>
              <div className="flex items-center gap-4 pt-1">
                <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-2">
                  <span className="block size-3.5 rounded bg-accent" />
                  All found
                </span>
                <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-2">
                  <span className="block size-3.5 rounded bg-partial" />
                  Some found
                </span>
                <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-2">
                  <span className="block size-3.5 rounded border border-tile-line bg-tile" />
                  Not yet
                </span>
              </div>
            </div>

            {(countryCounts.ca.total > 0 || countryCounts.mx.total > 0) && (
              <div
                role="tablist"
                aria-label="Which map to show"
                className="mb-3 flex w-full gap-1 rounded-xl border border-line bg-surface-2 p-1 sm:w-auto sm:max-w-[600px]"
              >
                {(
                  [
                    { key: "all", label: MAP_VIEW_LABEL.all, ...countryCounts.all },
                    { key: "us", label: MAP_VIEW_LABEL.us, ...countryCounts.us },
                    { key: "ca", label: MAP_VIEW_LABEL.ca, ...countryCounts.ca },
                    { key: "mx", label: MAP_VIEW_LABEL.mx, ...countryCounts.mx },
                  ] as const
                )
                  .filter(({ key, total }) => key === "all" || key === "us" || total > 0)
                  .map(({ key, label, found: done, total }) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={mapView === key}
                    onClick={() => setMapView(key)}
                    className={`flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0 rounded-lg border px-1 text-[13px] font-semibold leading-tight transition-colors sm:h-10 sm:flex-row sm:gap-2 sm:px-3 sm:text-[13.5px] ${
                      mapView === key
                        ? "border-line bg-surface text-ink shadow-sm"
                        : "border-transparent text-ink-2 hover:text-ink"
                    }`}
                  >
                    {label}
                    <span className="font-display text-[11.5px] font-bold tabular-nums text-ink-3 sm:text-[12px]">
                      {done}/{total}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {board.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-ink-3">
                {status === "loading" ? "Loading the plate list…" : "No plate list available yet."}
              </div>
            ) : (
              <div role="tabpanel" aria-label={{ all: "North America", us: "USA", ca: "Canada", mx: "Mexico" }[mapView]}>
                {mapView === "mx" && countryCounts.mx.total > 0 ? (
                  <MexicoMap
                    found={foundCodes}
                    complete={completeCodes}
                    nearby={nearbyCodes}
                    available={availableCodes}
                    onSelect={showStackByCode}
                  />
                ) : mapView === "all" && (countryCounts.ca.total > 0 || countryCounts.mx.total > 0) ? (
                  <NorthAmericaMap
                    found={foundCodes}
                    complete={completeCodes}
                    nearby={nearbyCodes}
                    available={availableCodes}
                    onSelect={showStackByCode}
                  />
                ) : mapView === "ca" && countryCounts.ca.total > 0 ? (
                  <CanadaMap
                    found={foundCodes}
                    complete={completeCodes}
                    nearby={nearbyCodes}
                    available={availableCodes}
                    onSelect={showStackByCode}
                  />
                ) : (
                  <UsMap
                    found={foundCodes}
                    complete={completeCodes}
                    nearby={nearbyCodes}
                    available={availableCodes}
                    onSelect={showStackByCode}
                  />
                )}
              </div>
            )}
          </section>
        </div>

        <div className="sticky top-0 z-20 -mx-4 mt-6 flex flex-wrap items-center gap-3 border-b border-line bg-bg px-4 py-3 sm:static sm:mx-0 sm:border-0 sm:px-0 sm:py-0">
          <div className="relative w-full max-w-[460px] grow">
            <span className="pointer-events-none absolute left-3.5 top-3.5 text-ink-3">
              <SearchIcon />
            </span>
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onFocus={() => {
                // Mobile browsers default to centering a focused input in the viewport,
                // which then lands under the keyboard once it opens, hiding the results
                // below it. Force it to the top of the viewport instead — combined with
                // this row being sticky, it stays pinned there even if the browser tries
                // to re-scroll once the keyboard finishes animating in.
                searchInputRef.current?.scrollIntoView({ block: "start" });
                setSearchFocused(true);
              }}
              onBlur={() => setSearchFocused(false)}
              placeholder="Search a state, province, plate or slogan"
              aria-label="Search plates"
              className="h-11 w-full rounded-lg border border-line-2 bg-surface pl-11 pr-10 text-base outline-none transition-shadow placeholder:text-ink-3 focus:border-accent focus:ring-[3px] focus:ring-accent-soft sm:text-[14.5px]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-1.5 top-1.5 flex size-8 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <CloseIcon size={16} />
              </button>
            )}
          </div>

          <div className="flex gap-1 rounded-xl border border-line bg-surface-2 p-1">
            {filters.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                aria-pressed={filter === key}
                className={`h-9 rounded-lg border px-3.5 text-[13.5px] font-semibold transition-colors ${
                  filter === key
                    ? "border-line bg-surface text-ink shadow-sm"
                    : "border-transparent text-ink-2 hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <span className="ml-auto hidden text-[13.5px] font-semibold text-ink-3 sm:inline">
            {visible.length === scoped.length
              ? `Showing all ${scoped.length}`
              : `Showing ${visible.length} of ${scoped.length}`}
          </span>
        </div>

        {/*
          Typing narrows `visible` and shrinks this block, which shrinks the whole
          page. If that happens while the search bar is pinned near the top of the
          scrolled viewport, the browser has nowhere left to scroll and snaps back
          up — yanking the input (and the keyboard's focus target) with it. Reserve
          a full screen's worth of height while focused so the page never gets
          shorter than the current scroll position while typing.
        */}
        <div className={searchFocused ? "min-h-[100dvh] sm:min-h-0" : undefined}>
          {visible.length > 0 ? (
            wide ? (
              // Desktop: a grid of closed stacks, and the picked one fanned out
              // in a panel that stays in view while the grid scrolls.
              <div className="mt-4 flex items-start gap-6">
                <div className="grid min-w-0 grow grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-4">
                  {visible.map((stack) => (
                    <StackTile
                      key={stack.key}
                      stack={stack}
                      selected={stack.key === openKey}
                      nearby={stackIsNearby(stack, nearbyCodes)}
                      onSelect={() => setOpenKey(stack.key)}
                    />
                  ))}
                </div>
                <aside
                  ref={panelRef}
                  aria-label="Plates in the selected stack"
                  className="sticky top-4 max-h-[calc(100vh-2rem)] w-[400px] shrink-0 overflow-y-auto rounded-2xl border border-line bg-surface p-5 shadow-card"
                >
                  {openStack ? (
                    <PlateStack
                      key={openStack.key}
                      stack={openStack}
                      open
                      onToggleOpen={() => setOpenKey(null)}
                      onTogglePlate={handleToggle}
                      onShowDetail={(plate) => setDetailId(plate.id)}
                      headingLevel="h2"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 px-3 py-16 text-center">
                      <h2 className="text-lg font-bold">Pick a state</h2>
                      <p className="text-sm text-ink-2">Its plates fan out here, standard plate on top.</p>
                    </div>
                  )}
                </aside>
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-4">
                {visible.map((stack) => (
                  <div key={stack.key} id={`stack-${stack.key}`} className="scroll-mt-36">
                    <PlateStack
                      stack={stack}
                      open={stack.key === openKey}
                      onToggleOpen={() => setOpenKey(stack.key === openKey ? null : stack.key)}
                      onTogglePlate={handleToggle}
                      onShowDetail={(plate) => setDetailId(plate.id)}
                    />
                  </div>
                ))}
              </div>
            )
          ) : (
            board.length > 0 && (
              <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-line bg-surface px-6 py-16 text-center">
                <h3 className="text-lg font-semibold">
                  {query
                    ? `Nothing matches “${query}”${mapView === "all" ? "" : ` in ${MAP_VIEW_LABEL[mapView]}`}`
                    : "Nothing here yet"}
                </h3>
                <p className="mt-2 max-w-sm text-sm text-ink-2">
                  Try a state or province, a slogan like “Live Free or Die”, or clear the filter.
                </p>
                {elsewhere > 0 && (
                  <button
                    type="button"
                    onClick={() => setMapView("all")}
                    className="mt-4 flex h-11 items-center rounded-lg border border-accent-line bg-accent-soft px-4 text-sm font-semibold text-accent transition-colors hover:border-accent"
                  >
                    Show {elsewhere} in all countries
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                  className="mt-4 flex h-11 items-center rounded-lg border border-line-2 bg-surface px-4 text-sm font-semibold transition-colors hover:bg-surface-2"
                >
                  Clear search and filters
                </button>
              </div>
            )
          )}
        </div>

        <footer className="mt-8 flex flex-col gap-1.5 border-t border-line pt-5 text-[13px] text-ink-3 sm:flex-row sm:items-center sm:justify-between">
          <span>Plate list cached on this device {savedAtLabel(savedAt)} · your finds never leave this device</span>
          <span>
            A road game by{" "}
            <a href="https://cadegray.dev" className="font-semibold text-accent hover:text-ink hover:underline">
              Cade Gray
            </a>
          </span>
        </footer>
      </main>

      <PlateDetail plate={detail} onClose={() => setDetailId(null)} onToggle={handleToggle} />
      <HowToPlay open={showHow} onClose={() => setShowHow(false)} />
      <ConfirmReset
        open={showReset}
        count={foundCount}
        onCancel={() => setShowReset(false)}
        onConfirm={() => {
          reset();
          setShowReset(false);
          setJustFoundId(null);
        }}
      />
      {justFound && toast && (
        <StateFoundToast
          plate={justFound}
          title={toast.title}
          detail={toast.detail}
          onUndo={() => {
            toggle(justFound.id);
            setJustFoundId(null);
          }}
          onDismiss={() => setJustFoundId(null)}
        />
      )}
    </div>
  );
}
