import { useCallback, useEffect, useMemo, useState } from "react";

/** One road trip. At most one has no endedAt: that is the active trip. */
export interface Trip {
  id: string;
  name: string;
  startedAt: number;
  endedAt: number | null;
}

/**
 * One plate logged once. The passport (the all-time record) and every trip's
 * board are both read from this one list, so they can never disagree.
 */
export interface Sighting {
  plateId: number;
  /** null: logged with no trip running, or carried over from before trips existed. */
  tripId: string | null;
  at: number;
}

const TRIPS_KEY = "platefind:trips";
const SIGHTINGS_KEY = "platefind:sightings";
// The first version's key. Read once to migrate, and never deleted, so an older
// build opened from a stale cache still sees what it saved.
const LEGACY_KEY = "checkedPlates";

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch (error) {
    console.error(`Could not read ${key}:`, error);
    return null;
  }
}

function isTrip(value: unknown): value is Trip {
  const trip = value as Trip;
  return (
    typeof trip?.id === "string" &&
    typeof trip.name === "string" &&
    typeof trip.startedAt === "number" &&
    (trip.endedAt === null || typeof trip.endedAt === "number")
  );
}

function isSighting(value: unknown): value is Sighting {
  const sighting = value as Sighting;
  return (
    typeof sighting?.plateId === "number" &&
    (sighting.tripId === null || typeof sighting.tripId === "string") &&
    typeof sighting.at === "number"
  );
}

function readTrips(): Trip[] {
  const parsed = readJson<unknown>(TRIPS_KEY);
  return Array.isArray(parsed) ? parsed.filter(isTrip) : [];
}

/**
 * The saved sightings, or, on the first run of this version, the plates the
 * old board had checked, carried into the passport with no trip. They have no
 * real date, so they are stamped 0 and sort as the oldest finds.
 */
function readSightings(): Sighting[] {
  const parsed = readJson<unknown>(SIGHTINGS_KEY);
  if (Array.isArray(parsed)) return parsed.filter(isSighting);
  const legacy = readJson<unknown>(LEGACY_KEY);
  if (!Array.isArray(legacy)) return [];
  return [...new Set(legacy.filter((id): id is number => typeof id === "number"))].map((plateId) => ({
    plateId,
    tripId: null,
    at: 0,
  }));
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Could not save ${key}:`, error);
  }
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** What one plate looks like from the board you are playing. */
export interface PlateLog {
  /** Logged on this board: the active trip, or the passport's own no-trip finds. */
  here: boolean;
  /** In the passport at all, from any trip or none. */
  inPassport: boolean;
  /** The plate's first ever sighting is on the active trip. */
  newToPassport: boolean;
  /** Where the plate was first logged, when that wasn't this board. */
  firstElsewhere: Sighting | null;
}

export function useTrips() {
  const [trips, setTrips] = useState<Trip[]>(readTrips);
  const [sightings, setSightings] = useState<Sighting[]>(readSightings);

  useEffect(() => write(TRIPS_KEY, trips), [trips]);
  useEffect(() => write(SIGHTINGS_KEY, sightings), [sightings]);

  const activeTrip = trips.find((trip) => trip.endedAt === null) ?? null;
  const activeId = activeTrip?.id ?? null;

  /** Each plate's earliest sighting. */
  const firstSeen = useMemo(() => {
    const first = new Map<number, Sighting>();
    for (const sighting of sightings) {
      const current = first.get(sighting.plateId);
      if (!current || sighting.at < current.at) first.set(sighting.plateId, sighting);
    }
    return first;
  }, [sightings]);

  /** Plates logged on the board you are playing right now. */
  const here = useMemo(
    () => new Set(sightings.filter((s) => s.tripId === activeId).map((s) => s.plateId)),
    [sightings, activeId],
  );

  const logFor = useCallback(
    (plateId: number): PlateLog => {
      const first = firstSeen.get(plateId) ?? null;
      return {
        here: here.has(plateId),
        inPassport: first !== null,
        newToPassport: activeId !== null && first?.tripId === activeId,
        firstElsewhere: first && first.tripId !== activeId ? first : null,
      };
    },
    [firstSeen, here, activeId],
  );

  /** Log a plate on the board you are playing, or take it back off. */
  const toggle = useCallback(
    (plateId: number) => {
      setSightings((current) => {
        const on = current.some((s) => s.plateId === plateId && s.tripId === activeId);
        return on
          ? current.filter((s) => !(s.plateId === plateId && s.tripId === activeId))
          : [...current, { plateId, tripId: activeId, at: Date.now() }];
      });
    },
    [activeId],
  );

  const startTrip = useCallback((name: string) => {
    const now = Date.now();
    setTrips((current) => [
      // one trip at a time: starting a new one ends whatever was running
      ...current.map((trip) => (trip.endedAt === null ? { ...trip, endedAt: now } : trip)),
      { id: newId(), name: name.trim() || defaultTripName(now), startedAt: now, endedAt: null },
    ]);
  }, []);

  const endTrip = useCallback(() => {
    const now = Date.now();
    setTrips((current) => current.map((trip) => (trip.endedAt === null ? { ...trip, endedAt: now } : trip)));
  }, []);

  const renameTrip = useCallback((id: string, name: string) => {
    if (!name.trim()) return;
    setTrips((current) => current.map((trip) => (trip.id === id ? { ...trip, name: name.trim() } : trip)));
  }, []);

  /** Removes the trip and its sightings; plates also logged elsewhere stay in the passport. */
  const deleteTrip = useCallback((id: string) => {
    setTrips((current) => current.filter((trip) => trip.id !== id));
    setSightings((current) => current.filter((s) => s.tripId !== id));
  }, []);

  /** Swaps in trips and sightings merged from another device (cloud sync). */
  const replace = useCallback((next: { trips: Trip[]; sightings: Sighting[] }) => {
    setTrips(next.trips);
    setSightings(next.sightings);
  }, []);

  /** Wipes every trip and the whole passport. */
  const resetAll = useCallback(() => {
    setTrips([]);
    setSightings([]);
    try {
      localStorage.removeItem(LEGACY_KEY);
      localStorage.removeItem("platefind:lastFound");
    } catch {
      // the state reset already happened
    }
  }, []);

  return {
    trips,
    sightings,
    activeTrip,
    firstSeen,
    logFor,
    toggle,
    startTrip,
    endTrip,
    renameTrip,
    deleteTrip,
    resetAll,
    replace,
  };
}

export function defaultTripName(at: number) {
  return `Trip · ${new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
}
