import { OTHER_US, countryOf, placeName, type Country } from "../data/states";
import type { BoardPlate } from "../types";

export type StackStatus = "none" | "some" | "all";

/**
 * One state's (or province's) plates, standard plate first. The non-state US
 * issuers, D.C. on top, share a single "Other U.S." stack.
 */
export interface PlateStack {
  key: string;
  name: string;
  /** Second line under the name; only the Other U.S. stack has one. */
  sub: string | null;
  /** Map code, or null for the Other U.S. stack, which has no single shape. */
  code: string | null;
  country: Country;
  /** True for the Other U.S. stack: its plates come from different issuers. */
  misc: boolean;
  plates: BoardPlate[];
  found: number;
  total: number;
  status: StackStatus;
}

export const OTHER_US_KEY = "other-us";

const OTHER_US_ORDER = new Map(OTHER_US.map(({ state }, index) => [state, index]));
const OTHER_US_KIND = new Map(OTHER_US.map(({ state, kind }) => [state, kind]));

const order = (plate: BoardPlate) => plate.stack_order ?? 1;

function finish(stack: Omit<PlateStack, "found" | "total" | "status">): PlateStack {
  const found = stack.plates.filter((plate) => plate.found).length;
  const total = stack.plates.length;
  return { ...stack, found, total, status: found === 0 ? "none" : found === total ? "all" : "some" };
}

/**
 * Group the board into stacks: the Other U.S. stack first, then every state and
 * province by name. Within a stack, plates follow stack_order (1 is the
 * standard plate); the Other U.S. stack follows OTHER_US instead.
 */
export function buildStacks(board: BoardPlate[]): PlateStack[] {
  const groups = new Map<string, BoardPlate[]>();
  const other: BoardPlate[] = [];
  for (const plate of board) {
    if (OTHER_US_ORDER.has(plate.state)) {
      other.push(plate);
      continue;
    }
    const key = plate.code ?? `state:${plate.state}`;
    const list = groups.get(key);
    if (list) list.push(plate);
    else groups.set(key, [plate]);
  }

  const stacks = [...groups.entries()].map(([key, plates]) => {
    const sorted = [...plates].sort((a, b) => order(a) - order(b) || a.id - b.id);
    const code = sorted[0].code;
    return finish({
      key,
      name: code ? placeName(code) : sorted[0].state,
      sub: null,
      code,
      country: countryOf(code),
      misc: false,
      plates: sorted,
    });
  });
  stacks.sort((a, b) => a.name.localeCompare(b.name));

  if (other.length) {
    other.sort(
      (a, b) =>
        (OTHER_US_ORDER.get(a.state) ?? 99) - (OTHER_US_ORDER.get(b.state) ?? 99) || order(a) - order(b),
    );
    stacks.unshift(
      finish({
        key: OTHER_US_KEY,
        name: "Other U.S.",
        sub: "D.C., territories, federal & tribal",
        code: null,
        country: "us",
        misc: true,
        plates: other,
      }),
    );
  }
  return stacks;
}

/** What a plate is called on its card in the stack. */
export function plateTitle(stack: PlateStack, plate: BoardPlate): string {
  if (stack.misc) return plate.state === "District of Columbia" ? "Washington, D.C." : plate.state;
  return order(plate) === 1 ? "Standard plate" : plate.design_name;
}

/** The small line under a plate's title: its rank, or what kind of issuer it is. */
export function plateMeta(stack: PlateStack, plate: BoardPlate): string {
  if (stack.misc) return OTHER_US_KIND.get(plate.state) ?? "";
  if (order(plate) === 1) return stack.total > 1 ? `${plate.design_name} · standard issue` : plate.design_name;
  return plate.popularity_rank ? `Specialty · #${plate.popularity_rank}` : "Specialty · unranked";
}

/** "2 of 6 found", "All found", "None found yet". */
export function statusLabel(stack: Pick<PlateStack, "found" | "total" | "status">): string {
  if (stack.status === "all") return "All found";
  if (stack.status === "none") return "None found yet";
  return `${stack.found} of ${stack.total} found`;
}
