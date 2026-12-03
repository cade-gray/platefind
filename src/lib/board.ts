import { codeForState, countryOf, plateColors, plateEdge } from "../data/states";
import type { PlateLog } from "../hooks/useTrips";
import type { BoardPlate, Plate } from "../types";
import { buildStacks, type PlateStack } from "./stacks";

/** "trip": the active trip's board. "passport": every plate ever logged. */
export type BoardMode = "trip" | "passport";

export interface Board {
  plates: BoardPlate[];
  stacks: PlateStack[];
  /** Map code -> the stack it opens. D.C. opens the Other U.S. stack it sits on top of. */
  stackByCode: Map<string, PlateStack>;
  /** Codes with some plates found, every plate found, and a first for the passport. */
  foundCodes: Set<string>;
  completeCodes: Set<string>;
  freshCodes: Set<string>;
  found: number;
  /** States and provinces: every stack but Other U.S., whose issuers are not states. */
  places: { found: number; complete: number; total: number };
  /** Plates on this board that are firsts for the passport. */
  fresh: number;
  countries: Record<"all" | "us" | "ca" | "mx", { found: number; total: number }>;
}

export function buildBoard(plates: Plate[], logFor: (id: number) => PlateLog, mode: BoardMode): Board {
  const board = plates
    .map((plate) => {
      const code = codeForState(plate.state);
      const colors = plateColors(code);
      const log = logFor(plate.id);
      return {
        ...plate,
        code,
        ...colors,
        edge: plateEdge(colors.face),
        log,
        found: mode === "trip" ? log.here : log.inPassport,
      };
    })
    .sort((a, b) => a.state.localeCompare(b.state));

  const stacks = buildStacks(board);
  const stackByCode = new Map<string, PlateStack>();
  for (const stack of stacks) for (const plate of stack.plates) if (plate.code) stackByCode.set(plate.code, stack);

  const total = new Map<string, number>();
  const spotted = new Map<string, number>();
  const freshCodes = new Set<string>();
  const countries = {
    all: { found: 0, total: 0 },
    us: { found: 0, total: 0 },
    ca: { found: 0, total: 0 },
    mx: { found: 0, total: 0 },
  };
  let fresh = 0;
  for (const plate of board) {
    for (const bucket of [countries.all, countries[countryOf(plate.code)]]) {
      bucket.total += 1;
      if (plate.found) bucket.found += 1;
    }
    if (mode === "trip" && plate.found && plate.log.newToPassport) {
      fresh += 1;
      if (plate.code) freshCodes.add(plate.code);
    }
    if (!plate.code) continue;
    total.set(plate.code, (total.get(plate.code) ?? 0) + 1);
    if (plate.found) spotted.set(plate.code, (spotted.get(plate.code) ?? 0) + 1);
  }

  const placeStacks = stacks.filter((stack) => !stack.misc);
  return {
    plates: board,
    stacks,
    stackByCode,
    foundCodes: new Set(spotted.keys()),
    completeCodes: new Set([...spotted].filter(([code, count]) => count === total.get(code)).map(([code]) => code)),
    freshCodes,
    found: countries.all.found,
    places: {
      found: placeStacks.filter((stack) => stack.status !== "none").length,
      complete: placeStacks.filter((stack) => stack.status === "all").length,
      total: placeStacks.length,
    },
    fresh,
    countries,
  };
}
