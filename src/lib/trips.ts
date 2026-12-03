import { codeForState } from "../data/states";
import type { Sighting, Trip } from "../hooks/useTrips";
import type { Plate } from "../types";

export interface TripSummary {
  plates: number;
  /** Distinct states and provinces (Other U.S. issuers don't count). */
  places: number;
  /** Plates whose first ever sighting is on this trip. */
  firsts: number;
  /** The trip's finds, newest first. */
  finds: Array<{ plate: Plate; at: number; first: boolean }>;
}

/** The numbers on a trip's card and recap. `tripId` null is the no-trip passport entries. */
export function summarize(
  tripId: string | null,
  sightings: Sighting[],
  plateById: Map<number, Plate>,
  firstSeen: Map<number, Sighting>,
): TripSummary {
  const finds = sightings
    .filter((s) => s.tripId === tripId)
    .map((s) => ({ plate: plateById.get(s.plateId), at: s.at, first: firstSeen.get(s.plateId)?.tripId === tripId }))
    .filter((find): find is { plate: Plate; at: number; first: boolean } => Boolean(find.plate))
    .sort((a, b) => b.at - a.at);
  const places = new Set(finds.map(({ plate }) => codeForState(plate.state)).filter((code) => code && code !== "DC"));
  return { plates: finds.length, places: places.size, firsts: finds.filter((f) => f.first).length, finds };
}

const DAY = 24 * 60 * 60 * 1000;

/** "Day 3" of a running trip. */
export function tripDay(trip: Trip, now = Date.now()) {
  const start = new Date(trip.startedAt);
  start.setHours(0, 0, 0, 0);
  return Math.floor((now - start.getTime()) / DAY) + 1;
}

export function shortDate(at: number) {
  return new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** "Mar 14 – Mar 20, 2026", or "Mar 14, 2026" for a one-day trip. */
export function tripDates(trip: Trip) {
  const end = trip.endedAt ?? Date.now();
  const year = new Date(end).getFullYear();
  const first = shortDate(trip.startedAt);
  const last = shortDate(end);
  return first === last ? `${first}, ${year}` : `${first} – ${last}, ${year}`;
}

/** "just now", "12 min ago", "3 hr ago", or a date. */
export function timeAgo(at: number, now = Date.now()) {
  const minutes = Math.round((now - at) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return shortDate(at);
}
