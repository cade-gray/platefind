/*
 * The pure half of cloud sync: working out what changed on this device, and
 * folding in what changed elsewhere. useSync does the storage and the network.
 *
 * Records travel in the API's shape (snake_case, ms timestamps). Every one
 * carries updated_at, the time it changed on the device that changed it, and
 * a deleted flag; the server keeps whichever copy of a record is newest.
 */
import type { Sighting, Trip } from "../hooks/useTrips";

export interface Snapshot {
  trips: Trip[];
  sightings: Sighting[];
}

export interface TripRecord {
  id: string;
  name: string;
  started_at: number;
  ended_at: number | null;
  updated_at: number;
  deleted: boolean;
}

export interface SightingRecord {
  plate_id: number;
  trip_id: string | null;
  at: number;
  updated_at: number;
  deleted: boolean;
}

/** Changes made here that the server has not confirmed yet, by record key. */
export interface Pending {
  trips: Record<string, TripRecord>;
  sightings: Record<string, SightingRecord>;
}

export const emptyPending = (): Pending => ({ trips: {}, sightings: {} });

export function isEmpty(pending: Pending) {
  return Object.keys(pending.trips).length === 0 && Object.keys(pending.sightings).length === 0;
}

/** One sighting per plate per board: the trip, or no trip. */
export function sightingKey(plateId: number, tripId: string | null) {
  return `${plateId}|${tripId ?? ""}`;
}

const tripRecord = (trip: Trip, updatedAt: number, deleted = false): TripRecord => ({
  id: trip.id,
  name: trip.name,
  started_at: trip.startedAt,
  ended_at: trip.endedAt,
  updated_at: updatedAt,
  deleted,
});

const sightingRecord = (s: Sighting, updatedAt: number, deleted = false): SightingRecord => ({
  plate_id: s.plateId,
  trip_id: s.tripId,
  at: s.at,
  updated_at: updatedAt,
  deleted,
});

const sameTrip = (a: Trip, b: Trip) =>
  a.name === b.name && a.startedAt === b.startedAt && a.endedAt === b.endedAt;

/** Records for everything that differs between two states of this device. */
export function diff(prev: Snapshot, next: Snapshot, now: number): Pending {
  const out = emptyPending();

  const prevTrips = new Map(prev.trips.map((t) => [t.id, t]));
  const nextTrips = new Map(next.trips.map((t) => [t.id, t]));
  for (const [id, trip] of nextTrips) {
    const before = prevTrips.get(id);
    if (!before || !sameTrip(before, trip)) out.trips[id] = tripRecord(trip, now);
  }
  for (const [id, trip] of prevTrips) {
    if (!nextTrips.has(id)) out.trips[id] = tripRecord(trip, now, true);
  }

  const key = (s: Sighting) => sightingKey(s.plateId, s.tripId);
  const prevSightings = new Map(prev.sightings.map((s) => [key(s), s]));
  const nextSightings = new Map(next.sightings.map((s) => [key(s), s]));
  for (const [k, s] of nextSightings) {
    const before = prevSightings.get(k);
    if (!before || before.at !== s.at) out.sightings[k] = sightingRecord(s, now);
  }
  for (const [k, s] of prevSightings) {
    if (!nextSightings.has(k)) out.sightings[k] = sightingRecord(s, now, true);
  }

  return out;
}

/** Every record on this device, for the first sync after signing in. */
export function everything(snapshot: Snapshot, now: number): Pending {
  return diff({ trips: [], sightings: [] }, snapshot, now);
}

/** Later changes replace earlier ones to the same record. */
export function merge(into: Pending, changes: Pending): Pending {
  return {
    trips: { ...into.trips, ...changes.trips },
    sightings: { ...into.sightings, ...changes.sightings },
  };
}

/**
 * Drops the changes the server has now seen. A record changed again while the
 * request was in flight has a newer updated_at and stays for the next sync.
 */
export function confirm(pending: Pending, sent: Pending): Pending {
  const keep = <T extends { updated_at: number }>(current: Record<string, T>, done: Record<string, T>) =>
    Object.fromEntries(Object.entries(current).filter(([k, r]) => done[k]?.updated_at !== r.updated_at));
  return { trips: keep(pending.trips, sent.trips), sightings: keep(pending.sightings, sent.sightings) };
}

/**
 * Folds the server's records into this device's state. A record with an
 * unsent local change is left alone: that change goes up next, and the
 * server's answer to it settles which copy wins.
 */
export function applyRemote(
  snapshot: Snapshot,
  remote: { trips: TripRecord[]; sightings: SightingRecord[] },
  pending: Pending,
): Snapshot {
  const trips = new Map(snapshot.trips.map((t) => [t.id, t]));
  for (const r of remote.trips) {
    if (pending.trips[r.id]) continue;
    if (r.deleted) trips.delete(r.id);
    else trips.set(r.id, { id: r.id, name: r.name, startedAt: r.started_at, endedAt: r.ended_at });
  }

  const sightings = new Map(snapshot.sightings.map((s) => [sightingKey(s.plateId, s.tripId), s]));
  for (const r of remote.sightings) {
    const k = sightingKey(r.plate_id, r.trip_id);
    if (pending.sightings[k]) continue;
    if (r.deleted) sightings.delete(k);
    else sightings.set(k, { plateId: r.plate_id, tripId: r.trip_id, at: r.at });
  }

  return {
    trips: [...trips.values()].sort((a, b) => a.startedAt - b.startedAt),
    sightings: [...sightings.values()],
  };
}

/**
 * Only one trip can be running. Two devices that each started one offline
 * meet here: the later start wins, and the earlier trip ends when it began.
 */
export function oneActiveTrip(snapshot: Snapshot): Snapshot {
  const active = snapshot.trips.filter((t) => t.endedAt === null);
  if (active.length < 2) return snapshot;
  const latest = active.reduce((a, b) => (b.startedAt > a.startedAt ? b : a));
  return {
    ...snapshot,
    trips: snapshot.trips.map((t) =>
      t.endedAt === null && t.id !== latest.id ? { ...t, endedAt: Math.max(t.startedAt, latest.startedAt) } : t,
    ),
  };
}
