import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SideNavItems, TabBar, type Tab } from "./components/AppNav";
import { BoardMap, type MapView } from "./components/BoardMap";
import { ConfirmReset } from "./components/ConfirmReset";
import { ConnectionBanner, ConnectionChip } from "./components/ConnectionChip";
import { HeadlightToggle } from "./components/HeadlightToggle";
import { HowToPlay } from "./components/HowToPlay";
import { ChevronDownIcon, CloseIcon, InfoIcon, RoadIcon, SearchIcon, StarIcon } from "./components/Icons";
import { NearbyStrip } from "./components/NearbyStrip";
import { PassportView } from "./components/PassportView";
import { PlateGroups, type PlateGroup } from "./components/PlateGroups";
import { PlateDetail } from "./components/PlateDetail";
import { PlateFace } from "./components/PlateFace";
import { LoadRing, PlateLoading } from "./components/PlateLoading";
import { PlateMark } from "./components/PlateMark";
import { Sheet } from "./components/Sheet";
import { StateFoundToast } from "./components/StateFoundToast";
import { StateList } from "./components/StateList";
import { StatePlates } from "./components/StatePlates";
import { SyncCard } from "./components/SyncCard";
import { TripsView } from "./components/TripsView";
import { countryOf } from "./data/states";
import { buildBoard, shownMapView, type Board } from "./lib/board";
import { loadedPercent } from "./lib/plateProgress";
import { savedAtLabel } from "./lib/savedAt";
import { searchRank } from "./lib/searchRank";
import { plateTitle, type PlateStack as Stack } from "./lib/stacks";
import { shortDate, summarize, timeAgo, tripDay } from "./lib/trips";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { useNearby } from "./hooks/useNearby";
import { usePlates } from "./hooks/usePlates";
import { useTheme } from "./hooks/useTheme";
import { useSync } from "./hooks/useSync";
import { useTrips, type Sighting } from "./hooks/useTrips";
import type { BoardPlate, Plate } from "./types";

type Filter = "all" | "missing" | "found";
/** What Play lists: whole states (and territories), or plates one by one. */
type Unit = "states" | "plates";

const COUNTRY_LABEL: Record<MapView, string> = { all: "All", us: "USA", ca: "Canada", mx: "Mexico" };

/**
 * A state is missing until any of its plates is found, and found from then on.
 * Its plates are counted one by one in the Plates view instead.
 */
function stateInFilter(stack: Stack, filter: Filter) {
  if (filter === "missing") return stack.status === "none";
  if (filter === "found") return stack.status !== "none";
  return true;
}

function plateInFilter(plate: BoardPlate, filter: Filter) {
  if (filter === "missing") return !plate.found;
  if (filter === "found") return plate.found;
  return true;
}

/**
 * The stacks the search box matches, best first: state names win over
 * slogans and descriptions. Each match keeps the plates that matched, or all
 * of them when the state's own name did.
 */
function search(stacks: Stack[], query: string): PlateGroup[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return stacks.map((stack) => ({ stack, plates: stack.plates }));
  return stacks
    .map((stack) => {
      const name = stack.name.toLowerCase();
      const nameRank = name.startsWith(needle) ? 1 : name.includes(needle) ? 3 : null;
      const matched = stack.plates
        .map((plate) => ({ plate, rank: searchRank(plate, needle) }))
        .filter((entry): entry is { plate: BoardPlate; rank: number } => entry.rank !== null);
      const ranks = [...matched.map((entry) => entry.rank), ...(nameRank === null ? [] : [nameRank])];
      return {
        stack,
        plates: nameRank === null ? matched.map((entry) => entry.plate) : stack.plates,
        rank: ranks.length ? Math.min(...ranks) : null,
      };
    })
    .filter((entry) => entry.rank !== null)
    .sort((a, b) => (a.rank as number) - (b.rank as number))
    .map(({ stack, plates }) => ({ stack, plates }));
}

export default function App() {
  const { theme, toggle: toggleTheme } = useTheme();
  const { plates, savedAt, status, progress, refresh } = usePlates();
  const trips = useTrips();
  const syncState = useMemo(() => ({ trips: trips.trips, sightings: trips.sightings }), [trips.trips, trips.sightings]);
  const sync = useSync(syncState, trips.replace);
  const { activeTrip, sightings, firstSeen, logFor } = trips;
  const nearby = useNearby();

  const [tab, setTab] = useState<Tab>("play");
  const [mapPassport, setMapPassport] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [unit, setUnit] = useState<Unit>("states");
  const [country, setCountry] = useState<MapView>("all");
  const [mapView, setMapView] = useState<MapView>("us");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [showHow, setShowHow] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [justFound, setJustFound] = useState<{ id: number; fresh: boolean; at: number } | null>(null);
  const wide = useMediaQuery("(min-width: 1024px)");
  const searchInputRef = useRef<HTMLInputElement>(null);

  // With a trip running you play its board; without one, the passport itself.
  const board = useMemo(() => buildBoard(plates, logFor, activeTrip ? "trip" : "passport"), [plates, logFor, activeTrip]);
  const passport = useMemo(
    () => (activeTrip ? buildBoard(plates, logFor, "passport") : board),
    [plates, logFor, activeTrip, board],
  );
  const mapBoard = activeTrip && !mapPassport ? board : passport;

  const plateById = useMemo(() => new Map<number, Plate>(plates.map((plate) => [plate.id, plate])), [plates]);
  const tripName = useCallback(
    (id: string) => trips.trips.find((trip) => trip.id === id)?.name ?? "a deleted trip",
    [trips.trips],
  );
  const describeSighting = useCallback(
    (sighting: Sighting) =>
      sighting.tripId
        ? `${tripName(sighting.tripId)} · ${shortDate(sighting.at)}`
        : sighting.at
          ? `no trip · ${shortDate(sighting.at)}`
          : "before trips",
    [tripName],
  );
  const summaryFor = useCallback(
    (tripId: string | null) => summarize(tripId, sightings, plateById, firstSeen),
    [sightings, plateById, firstSeen],
  );

  // Crossing a border while looking at one country's map follows you over.
  useEffect(() => {
    if (!nearby.code) return;
    const here: MapView = countryOf(nearby.code);
    setMapView((view) => (view === "all" ? view : here));
  }, [nearby.code]);

  // A new trip starts on its own board's map.
  useEffect(() => setMapPassport(false), [activeTrip?.id]);

  const nearbyCodes = useMemo(() => new Set(nearby.codes), [nearby.codes]);
  const scoped = useMemo(
    () => (country === "all" ? board.stacks : board.stacks.filter((stack) => stack.country === country)),
    [board.stacks, country],
  );
  const matched = useMemo(() => search(scoped, query), [scoped, query]);
  const visibleStates = useMemo(
    () => matched.map(({ stack }) => stack).filter((stack) => stateInFilter(stack, filter)),
    [matched, filter],
  );
  const visibleGroups = useMemo(
    () =>
      matched
        .map(({ stack, plates }) => ({ stack, plates: plates.filter((plate) => plateInFilter(plate, filter)) }))
        .filter((group) => group.plates.length > 0),
    [matched, filter],
  );
  const visibleCount =
    unit === "states" ? visibleStates.length : visibleGroups.reduce((sum, group) => sum + group.plates.length, 0);

  // Counts for the chips: the country picked, before the search box narrows it.
  const counts = useMemo(() => {
    const plateList = scoped.flatMap((stack) => stack.plates);
    return {
      states: {
        all: scoped.length,
        missing: scoped.filter((stack) => stateInFilter(stack, "missing")).length,
        found: scoped.filter((stack) => stateInFilter(stack, "found")).length,
      },
      plates: {
        all: plateList.length,
        missing: plateList.filter((plate) => !plate.found).length,
        found: plateList.filter((plate) => plate.found).length,
      },
    };
  }, [scoped]);
  const multiCountry = board.countries.ca.total > 0 || board.countries.mx.total > 0;

  const fullOpen = board.stacks.find((stack) => stack.key === openKey) ?? null;
  const openStack = fullOpen;
  const passportFoundFor = (stack: Stack) =>
    passport.stacks.find((item) => item.key === stack.key)?.found ?? stack.found;

  const detail = board.plates.find((plate) => plate.id === detailId) ?? null;

  const handleToggle = (id: number) => {
    const log = logFor(id);
    trips.toggle(id);
    setJustFound(log.here ? null : { id, fresh: !log.inPassport, at: Date.now() });
  };

  const showStack = (stack: Stack) => setOpenKey(stack.key);
  const showStackByCode = (code: string) => {
    const stack = board.stackByCode.get(code);
    if (stack) showStack(stack);
  };

  // The last plate logged on this board, for the card under the search box.
  const lastSighting = useMemo(() => {
    let last: Sighting | null = null;
    for (const sighting of sightings) {
      if (sighting.tripId !== (activeTrip?.id ?? null) || !sighting.at) continue;
      if (!last || sighting.at > last.at) last = sighting;
    }
    return last;
  }, [sightings, activeTrip]);
  const lastPlate = lastSighting ? board.plates.find((plate) => plate.id === lastSighting.plateId) ?? null : null;

  const firsts = useMemo(
    () =>
      [...firstSeen.values()]
        .filter((sighting) => sighting.at > 0)
        .sort((a, b) => b.at - a.at)
        .slice(0, 6)
        .map((sighting) => ({ plate: plateById.get(sighting.plateId), sighting }))
        .filter((entry): entry is { plate: Plate; sighting: Sighting } => Boolean(entry.plate)),
    [firstSeen, plateById],
  );

  const toastPlate = justFound ? board.plates.find((plate) => plate.id === justFound.id) ?? null : null;
  const toastStack = toastPlate ? board.stacks.find((stack) => stack.plates.some((p) => p.id === toastPlate.id)) : null;
  const toast =
    toastPlate && toastStack
      ? {
          title:
            toastStack.status === "all" && toastStack.total > 1
              ? `${toastStack.name}: all found!`
              : toastStack.found === 1 && !toastStack.misc
                ? `${toastStack.name} found!`
                : `${plateTitle(toastStack, toastPlate)} found!`,
          detail: justFound?.fresh
            ? "New to your passport"
            : toastStack.misc || toastStack.found === 1
              ? toastPlate.design_name
              : `${toastStack.found} of ${toastStack.total} in ${toastStack.name}`,
        }
      : null;

  const tripLabel = activeTrip ? `${activeTrip.name} · Day ${tripDay(activeTrip)}` : "No trip · Start one";

  const statePanel = (onClose?: () => void) =>
    openStack ? (
      <StatePlates
        key={openStack.key}
        stack={openStack}
        tripName={activeTrip?.name ?? null}
        describeSighting={describeSighting}
        passportFound={passportFoundFor(openStack)}
        onToggle={handleToggle}
        onShowDetail={(plate) => setDetailId(plate.id)}
        onClose={onClose}
        headingId="state-sheet-title"
      />
    ) : null;

  /** The desktop's right-hand panel: the picked state's plates, kept in view. */
  const desktopPanel = (
    <aside
      aria-label="Plates in the selected region"
      className="glass sticky top-6 max-h-[calc(100vh-3rem)] w-[380px] shrink-0 overflow-y-auto rounded-3xl p-5"
    >
      {statePanel(() => setOpenKey(null)) ?? (
        <div className="flex flex-col items-center gap-2 px-3 py-16 text-center">
          <h2 className="text-lg font-bold">Pick a region</h2>
          <p className="text-sm text-ink-2">Tap one on the map or in the list, and its plates show up here.</p>
        </div>
      )}
    </aside>
  );

  const stats = activeTrip
    ? [
        { value: board.places.found, label: board.places.found === 1 ? "region this trip" : "regions this trip" },
        { value: board.found, label: board.found === 1 ? "plate this trip" : "plates this trip" },
        { value: board.fresh, label: "new to passport", trip: true },
      ]
    : [
        { value: passport.places.found, label: "regions in passport" },
        { value: passport.found, label: "plates in passport" },
        { value: passport.places.complete, label: "regions complete" },
      ];

  const play = (
    <div className="flex flex-col gap-4">
      <div className="hidden items-end justify-between gap-4 lg:flex">
        <div>
          <p className={`text-[12px] font-bold uppercase tracking-[0.06em] ${activeTrip ? "text-trip" : "text-accent"}`}>
            {activeTrip ? `Day ${tripDay(activeTrip)}` : "No trip running"}
          </p>
          <h1 className="text-[30px] font-bold leading-tight">{activeTrip ? activeTrip.name : "Your plate passport"}</h1>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 lg:max-w-[560px]">
        {stats.map(({ value, label, trip }) => (
          <div
            key={label}
            className={`rounded-2xl border bg-surface px-3 pb-2.5 pt-3 ${trip ? "border-trip-line" : "border-line"}`}
          >
            <p className={`font-display text-[28px] font-bold leading-none tabular-nums ${trip ? "text-trip" : ""}`}>{value}</p>
            <p className="mt-1 text-[12px] leading-tight text-ink-2">{label}</p>
          </div>
        ))}
      </div>

      {!activeTrip && (
        <p className="text-[13.5px] leading-relaxed text-ink-2">
          Plates you log now go straight into your passport.{" "}
          <button type="button" onClick={() => setTab("trips")} className="font-semibold text-trip hover:underline">
            Start a trip
          </button>{" "}
          for a fresh board on the road.
        </p>
      )}

      <div className="relative lg:max-w-[560px]">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3">
          <SearchIcon size={20} />
        </span>
        <input
          ref={searchInputRef}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => searchInputRef.current?.scrollIntoView({ block: "start" })}
          placeholder="Search a region or slogan"
          aria-label="Search plates"
          className="h-[54px] w-full scroll-mt-4 rounded-full border border-line-2 bg-surface-2 pl-12 pr-12 text-base outline-none transition-shadow placeholder:text-ink-3 focus:border-accent focus:ring-[3px] focus:ring-accent-soft"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-surface-3 hover:text-ink"
          >
            <CloseIcon size={16} />
          </button>
        )}
      </div>

      {!query && (
        <div className="lg:max-w-[560px]">
          <NearbyStrip nearby={nearby} stackFor={(code) => board.stackByCode.get(code)} onOpenStack={showStack} />
        </div>
      )}

      {!query && lastPlate && lastSighting && (
        <div className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-3 lg:max-w-[560px]">
          <button
            type="button"
            onClick={() => setDetailId(lastPlate.id)}
            aria-label={`Details for ${lastPlate.state} ${lastPlate.design_name}`}
            className="w-[92px] shrink-0 overflow-hidden rounded-md"
            style={{ containerType: "inline-size" }}
          >
            <PlateFace plate={lastPlate} className="rounded-md" />
          </button>
          <div className="min-w-0 grow">
            <p className="truncate text-[15px] font-semibold">{lastPlate.state} found</p>
            <p className="truncate text-[12.5px] text-ink-2">
              {lastPlate.design_name} · {timeAgo(lastSighting.at)}
            </p>
            {lastPlate.log.newToPassport && (
              <p className="mt-1 flex items-center gap-1 text-[11.5px] font-bold text-trip">
                <StarIcon size={12} />
                New to your passport
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => trips.toggle(lastPlate.id)}
            className="flex h-11 shrink-0 items-center rounded-xl border border-line-2 px-3.5 text-[14px] font-semibold transition-colors hover:bg-surface-2"
          >
            Undo
          </button>
        </div>
      )}

      {/* On a phone the map, which carries this itself, is on another tab. */}
      {!wide && status === "loading" && (
        <section className="rounded-3xl border border-line bg-surface p-4">
          <PlateLoading progress={progress} />
        </section>
      )}

      {wide && (
        <section className="rounded-3xl border border-line bg-surface p-5">
          <BoardMap
            board={board}
            view={mapView}
            onView={setMapView}
            nearbyCodes={nearbyCodes}
            onSelect={showStackByCode}
            trip={Boolean(activeTrip)}
            loading={status === "loading"}
            progress={progress}
          />
        </section>
      )}

      {/*
        Every segment has a fixed share of its control, and each count sits under
        its label, so switching country (2-digit counts in Canada, 3-digit in the
        US) or States/Plates never changes a control's width or moves the rows.
      */}
      <div className="mt-1 flex flex-col gap-2 lg:max-w-[720px] lg:flex-row lg:items-stretch">
        {multiCountry && (
          <div className="grid grid-cols-4 gap-1 rounded-2xl border border-line bg-surface-2 p-1 lg:w-[300px] lg:shrink-0">
            {(["all", "us", "ca", "mx"] as const)
              .filter((key) => key === "all" || board.countries[key].total > 0)
              .map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCountry(key)}
                  aria-pressed={country === key}
                  className={`h-11 min-w-0 rounded-xl text-[13px] font-semibold transition-colors ${
                    country === key ? "bg-surface-3 text-ink shadow-sm" : "text-ink-2 hover:text-ink"
                  }`}
                >
                  {COUNTRY_LABEL[key]}
                </button>
              ))}
          </div>
        )}
        <div className="flex min-w-0 grow gap-2">
        <div className="grid w-[132px] shrink-0 grid-cols-2 gap-1 rounded-2xl border border-line bg-surface-2 p-1" role="group" aria-label="List regions or plates">
          {(
            [
              { key: "states", label: "Regions" },
              { key: "plates", label: "Plates" },
            ] as const
          ).map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setUnit(key)}
              aria-pressed={unit === key}
              className={`h-11 min-w-0 rounded-xl text-[13px] font-semibold transition-colors ${
                unit === key ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grid min-w-0 grow grid-cols-3 gap-1 rounded-2xl border border-line bg-surface-2 p-1" role="group" aria-label="Which to show">
          {(["all", "missing", "found"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
              aria-label={`${{ all: "All", missing: "Missing", found: "Found" }[key]} ${unit}: ${counts[unit][key]}`}
              className={`flex h-11 min-w-0 flex-col items-center justify-center rounded-xl text-[13px] font-semibold leading-tight transition-colors ${
                filter === key ? "bg-surface-3 text-ink shadow-sm" : "text-ink-2 hover:text-ink"
              }`}
            >
              {{ all: "All", missing: "Missing", found: "Found" }[key]}
              <span
                className={`font-display text-[11.5px] font-bold tabular-nums ${
                  filter === key && key === "found" ? "text-accent" : "text-ink-3"
                }`}
              >
                {counts[unit][key]}
              </span>
            </button>
          ))}
        </div>
        </div>
      </div>

      <p className="-mt-1 text-[13px] text-ink-2">
        {query.trim()
          ? `${visibleCount} ${unit === "states" ? (visibleCount === 1 ? "region" : "regions") : visibleCount === 1 ? "plate" : "plates"} match “${query.trim()}”`
          : {
              states: {
                all: "Every state, province and territory. Tap one to see its plates.",
                missing: "States, provinces and territories with no plate found yet.",
                found: "States, provinces and territories with at least one plate found.",
              },
              plates: {
                all: "Every plate, under its region.",
                missing: "Plates still to find, under their region.",
                found: "Plates you’ve found, under their region.",
              },
            }[unit][filter]}
      </p>

      {visibleCount > 0 ? (
        unit === "states" ? (
          <StateList stacks={visibleStates} selectedKey={wide ? openKey : null} nearbyCodes={nearbyCodes} onOpen={showStack} />
        ) : (
          <PlateGroups
            groups={visibleGroups}
            onTrip={Boolean(activeTrip)}
            describeSighting={describeSighting}
            onToggle={handleToggle}
            onShowDetail={(plate) => setDetailId(plate.id)}
            onOpenStack={showStack}
          />
        )
      ) : (
        board.plates.length > 0 && (
          <div className="flex flex-col items-center rounded-3xl border border-line bg-surface px-6 py-12 text-center">
            <h3 className="text-lg font-semibold">
              {query
                ? `Nothing matches “${query}”${country === "all" ? "" : ` in ${COUNTRY_LABEL[country]}`}`
                : filter === "found"
                  ? `No ${unit} found yet`
                  : `No ${unit} left to find`}
            </h3>
            <p className="mt-2 max-w-sm text-sm text-ink-2">
              Try a state or province, a slogan like “Live Free or Die”, or clear the filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFilter("all");
                setCountry("all");
              }}
              className="mt-4 flex h-11 items-center rounded-full border border-line-2 px-4 text-sm font-semibold transition-colors hover:bg-surface-2"
            >
              Clear search and filters
            </button>
          </div>
        )
      )}
    </div>
  );

  const map = (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold">Map</h1>
        {activeTrip && (
          <div className="flex gap-0.5 rounded-full border border-line bg-surface-2 p-1" role="group" aria-label="Which plates to show">
            {[
              { passport: false, label: "This trip" },
              { passport: true, label: "Passport" },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                onClick={() => setMapPassport(option.passport)}
                aria-pressed={mapPassport === option.passport}
                className={`h-9 rounded-full px-4 text-[13.5px] font-semibold transition-colors ${
                  mapPassport === option.passport ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <section className="rounded-3xl border border-line bg-surface p-4 sm:p-5">
        <BoardMap
          board={mapBoard}
          view={mapView}
          onView={setMapView}
          nearbyCodes={nearbyCodes}
          onSelect={showStackByCode}
          trip={mapBoard === board && Boolean(activeTrip)}
          loading={status === "loading"}
          progress={progress}
        />
      </section>

      <MapSummary
        board={mapBoard}
        view={shownMapView(mapView, mapBoard.countries)}
        label={mapBoard === board && activeTrip ? `${activeTrip.name} · Day ${tripDay(activeTrip)}` : "Passport"}
        trip={mapBoard === board && Boolean(activeTrip)}
      />
    </div>
  );

  const tripsView = (
    <TripsView
      trips={trips.trips}
      activeTrip={activeTrip}
      summaryFor={summaryFor}
      onStart={trips.startTrip}
      onEnd={trips.endTrip}
      onRename={trips.renameTrip}
      onDelete={trips.deleteTrip}
      onPlay={() => setTab("play")}
    />
  );

  const passportView = (
    <PassportView
      board={passport}
      tripCount={trips.trips.length}
      firsts={firsts}
      describeSighting={describeSighting}
      onReset={() => setShowReset(true)}
      sync={
        <SyncCard
          account={sync.account}
          status={sync.status}
          error={sync.error}
          syncedAt={sync.syncedAt}
          onSignIn={sync.signIn}
          onSignOut={sync.signOut}
          onSyncNow={sync.syncNow}
        />
      }
    />
  );

  const withPanel = tab === "play" || tab === "map";

  return (
    <div className="min-h-screen bg-bg lg:flex">
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col gap-6 border-r border-line px-4 py-6 lg:flex">
        <div className="px-2">
          <PlateMark />
        </div>
        <SideNavItems tab={tab} onTab={setTab} />
        <div className="grow" />
        <button
          type="button"
          onClick={() => setTab("trips")}
          className={`rounded-2xl border p-4 text-left transition-colors ${
            activeTrip ? "border-trip-line bg-trip-soft hover:border-trip" : "border-line bg-surface hover:bg-surface-2"
          }`}
        >
          <p className={`text-[11.5px] font-bold uppercase tracking-[0.06em] ${activeTrip ? "text-trip" : "text-ink-2"}`}>
            {activeTrip ? `Active trip · Day ${tripDay(activeTrip)}` : "No trip running"}
          </p>
          <p className="mt-1 truncate font-display text-[17px] font-bold">{activeTrip ? activeTrip.name : "Start a trip"}</p>
          <p className="mt-0.5 text-[12.5px] text-ink-2">
            {activeTrip
              ? `${board.places.found} regions · ${board.found} plates · ${board.fresh} new`
              : "Plates go straight into your passport"}
          </p>
        </button>
        <ConnectionChip status={status} savedAt={savedAt} progress={progress} onRetry={refresh} />
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowHow(true)}
            className="flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <InfoIcon />
            How to play
          </button>
          <HeadlightToggle theme={theme} onToggle={toggleTheme} width={72} height={44} />
        </div>
      </aside>

      <div className="min-w-0 grow">
        <header className="flex items-center justify-between gap-2 px-4 pb-1 pt-[calc(14px+env(safe-area-inset-top))] lg:hidden">
          <button
            type="button"
            onClick={() => setTab("trips")}
            className="glass flex h-11 min-w-0 items-center gap-2 rounded-full pl-2 pr-3.5 text-[14px] font-semibold"
          >
            <span
              className={`flex size-7 shrink-0 items-center justify-center rounded-full ${
                activeTrip ? "bg-trip text-trip-ink" : "bg-surface-3 text-ink-2"
              }`}
            >
              <RoadIcon size={15} />
            </span>
            <span className="truncate">{tripLabel}</span>
            <ChevronDownIcon size={14} className="shrink-0 text-ink-2" />
          </button>
          <div className="flex shrink-0 items-center gap-2">
            {/* The connection chip is desktop only; a phone gets just its ring,
                and only while a newer list is really downloading. */}
            {status === "updating" && progress && (
              <span
                role="img"
                aria-label={`Updating the plate list${loadedPercent(progress) ? `, ${loadedPercent(progress)}` : ""}`}
                className="glass flex size-11 items-center justify-center rounded-full"
              >
                <LoadRing progress={progress} size={22} thickness={3} />
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowHow(true)}
              aria-label="How to play"
              className="glass flex size-11 items-center justify-center rounded-full"
            >
              <InfoIcon />
            </button>
            <HeadlightToggle theme={theme} onToggle={toggleTheme} width={68} height={44} />
          </div>
        </header>

        <ConnectionBanner status={status} savedAt={savedAt} onRetry={refresh} />

        <main className="mx-auto max-w-[1320px] px-4 pb-[calc(110px+env(safe-area-inset-bottom))] pt-3 lg:px-10 lg:pb-12 lg:pt-8">
          <div className="flex items-start gap-8">
            <div className="min-w-0 grow">
              {tab === "play" && play}
              {tab === "map" && map}
              {tab === "trips" && <div className="mx-auto max-w-[640px]">{tripsView}</div>}
              {tab === "passport" && <div className="mx-auto max-w-[640px]">{passportView}</div>}
            </div>
            {wide && withPanel && desktopPanel}
          </div>

          <footer className="mt-10 flex flex-col gap-1.5 border-t border-line pt-5 text-[13px] text-ink-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Plate list cached on this device {savedAtLabel(savedAt)} ·{" "}
              {sync.account ? "your passport syncs to your account" : "your passport never leaves this device"}
            </span>
            <span>
              A road game by{" "}
              <a href="https://cadegray.dev" className="font-semibold text-accent hover:text-ink hover:underline">
                Cade Gray
              </a>
            </span>
          </footer>
        </main>
      </div>

      <TabBar tab={tab} onTab={setTab} />

      {!wide && openStack && (
        <Sheet onClose={() => setOpenKey(null)} labelledBy="state-sheet-title">
          {statePanel(() => setOpenKey(null))}
        </Sheet>
      )}

      <PlateDetail plate={detail} onClose={() => setDetailId(null)} onToggle={handleToggle} />
      <HowToPlay open={showHow} onClose={() => setShowHow(false)} />
      <ConfirmReset
        open={showReset}
        count={passport.found}
        onCancel={() => setShowReset(false)}
        onConfirm={() => {
          trips.resetAll();
          setShowReset(false);
          setJustFound(null);
        }}
      />
      {justFound && toastPlate && toast && (
        <StateFoundToast
          // a new find, even of the same plate again, starts a fresh toast and timer
          key={justFound.at}
          plate={toastPlate}
          title={toast.title}
          detail={toast.detail}
          fresh={justFound.fresh}
          onUndo={() => {
            trips.toggle(toastPlate.id);
            setJustFound(null);
          }}
          onDismiss={() => setJustFound(null)}
        />
      )}
    </div>
  );
}

/** What the summary calls a country's places, and its complete ones. */
const PLACE_NOUN: Record<MapView, { many: string; one: string }> = {
  all: { many: "states & provinces", one: "state" },
  us: { many: "states", one: "state" },
  ca: { many: "provinces & territories", one: "province" },
  mx: { many: "states", one: "state" },
};

/** The progress card under the map, for whichever country the map is showing. */
function MapSummary({ board, view, label, trip }: { board: Board; view: MapView; label: string; trip: boolean }) {
  const tally = board.countries[view];
  const { found, total } = tally.places;
  const noun = PLACE_NOUN[view];
  const heading = view === "all" ? label : `${label} · ${COUNTRY_LABEL[view]}`;
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 sm:p-5">
      <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-accent">{heading}</p>
      <p className="mt-1.5 flex items-baseline gap-2">
        <span className="font-display text-[34px] font-bold leading-none tabular-nums">{found}</span>
        <span className="text-[14px] text-ink-2">of {total} {noun.many}</span>
      </p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-3">
        <div
          className="h-full rounded-full bg-accent"
          style={{ width: `${total ? (found / total) * 100 : 0}%`, transition: "width .35s ease" }}
        />
      </div>
      <p className="mt-3 text-[13px] text-ink-2">
        {tally.found} {tally.found === 1 ? "plate" : "plates"}
        {trip
          ? ` this trip · ${tally.fresh} new to your passport`
          : ` in your passport · ${tally.places.complete} ${noun.one}${tally.places.complete === 1 ? "" : "s"} complete`}
      </p>
    </section>
  );
}
