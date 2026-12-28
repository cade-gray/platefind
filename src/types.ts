import type { PlateLog } from "./hooks/useTrips";

/** A plate design as returned by api.platefind.app. */
export interface Plate {
  id: number;
  state: string;
  country: string;
  design_name: string;
  design_description: string;
  design_reasoning: string;
  /** Hand-authored plate artwork; null until a design has been drawn. */
  svg_code: string | null;
  /**
   * Place in its state's stack, 1 being the standard plate on top. Missing from
   * a plate list cached before stacks existed, where every plate was a standard.
   */
  stack_order?: number;
  /** Place in the state's latest published count; null when it publishes none. */
  popularity_rank?: number | null;
  /**
   * What a specialty plate is for ("military", "college" and so on). Null for a
   * standard plate, and missing from a list saved before categories existed.
   */
  category?: string | null;
}

/** A plate joined to the local map/colour data we hold for its state. */
export interface BoardPlate extends Plate {
  /** Two-letter postal code, or null for anything we can't place on the map. */
  code: string | null;
  face: string;
  ink: string;
  edge: string;
  /** Counts on the board you are playing: this trip, or the passport with no trip running. */
  found: boolean;
  /** Where else this plate has been logged, and whether it is a first. */
  log: PlateLog;
}

export type Theme = "light" | "dark";

export type ConnectionStatus =
  | "loading" // first ever load, nothing cached yet
  | "online" // list matches the server
  | "updating" // showing the cached list while a refresh runs
  | "offline" // no network, cached list is recent
  | "stale" // no network and the cached list is over a month old
  | "error"; // network is up but the API did not answer
