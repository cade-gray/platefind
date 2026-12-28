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

/**
 * The API's plate categories, in the order their sections are listed. One this
 * build doesn't know goes under "More plates", so the API can add to them.
 */
const CATEGORIES: Array<{ key: string; title: string }> = [
  { key: "design", title: "State & general designs" },
  { key: "nature", title: "Nature, animals & farming" },
  { key: "cause", title: "Causes & charities" },
  { key: "sports", title: "Sports & racing" },
  { key: "college", title: "Colleges & universities" },
  { key: "school", title: "Schools" },
  { key: "military", title: "Military & veterans" },
  { key: "responders", title: "Fire, police & EMS" },
  { key: "organization", title: "Organizations & professions" },
  { key: "tribal", title: "Tribal nations" },
  { key: "government", title: "Government" },
];
const CATEGORY_TITLES = new Map(CATEGORIES.map(({ key, title }) => [key, title]));
const MORE_PLATES = "More plates";

/** The plates of one category within a group. */
export interface PlateSection {
  key: string;
  title: string;
  plates: BoardPlate[];
  found: number;
}

/** A place's plates: a whole state, or one issuer in the Other U.S. stack. */
export interface PlateGroup {
  key: string;
  /** The issuer's name and kind; null for a state, which needs no second heading. */
  heading: { name: string; kind: string } | null;
  /** The standard plate, and anything the API gave no category. */
  lead: BoardPlate[];
  sections: PlateSection[];
}

function groupOf(key: string, heading: PlateGroup["heading"], plates: BoardPlate[]): PlateGroup {
  const lead: BoardPlate[] = [];
  const byTitle = new Map<string, BoardPlate[]>();
  for (const plate of plates) {
    if (order(plate) === 1 || !plate.category) {
      lead.push(plate);
      continue;
    }
    const title = CATEGORY_TITLES.get(plate.category) ?? MORE_PLATES;
    const list = byTitle.get(title);
    if (list) list.push(plate);
    else byTitle.set(title, [plate]);
  }
  const sections: PlateSection[] = [];
  for (const title of [...CATEGORY_TITLES.values(), MORE_PLATES]) {
    const list = byTitle.get(title);
    if (!list) continue;
    sections.push({ key: `${key}:${title}`, title, plates: list, found: list.filter((plate) => plate.found).length });
  }
  return { key, heading, lead, sections };
}

/** Split some of a stack's plates, already in order, into places and categories. */
export function groupPlates(stack: PlateStack, plates: BoardPlate[]): PlateGroup[] {
  if (!stack.misc) return [groupOf(stack.key, null, plates)];
  const issuers = new Map<string, BoardPlate[]>();
  for (const plate of plates) {
    const list = issuers.get(plate.state);
    if (list) list.push(plate);
    else issuers.set(plate.state, [plate]);
  }
  return [...issuers].map(([state, list]) =>
    groupOf(state, { name: issuerName(state), kind: OTHER_US_KIND.get(state) ?? "" }, list),
  );
}

/** What a non-state issuer is called: D.C. goes by its everyday name. */
export function issuerName(state: string): string {
  return state === "District of Columbia" ? "Washington, D.C." : state;
}

/** Whose plate it is: the state, or the issuer within the Other U.S. stack. */
export function plateOwner(stack: PlateStack, plate: BoardPlate): string {
  return stack.misc ? issuerName(plate.state) : stack.name;
}

/** What a plate is called on its card in the stack. */
export function plateTitle(stack: PlateStack, plate: BoardPlate): string {
  if (order(plate) !== 1) return plate.design_name;
  return stack.misc ? issuerName(plate.state) : "Standard plate";
}

/**
 * The small line under a plate's title: what it is for, and its rank if it has
 * one. Under its section's heading (`sectioned`) only the rank is news.
 */
export function plateMeta(stack: PlateStack, plate: BoardPlate, sectioned = false): string {
  if (sectioned) return plate.popularity_rank ? `Specialty · #${plate.popularity_rank}` : "";
  if (order(plate) === 1) return stack.total > 1 ? `${plate.design_name} · standard issue` : plate.design_name;
  const category = plate.category ? CATEGORY_TITLES.get(plate.category) : null;
  const meta = [category ?? "Specialty"];
  if (stack.misc) meta.unshift(issuerName(plate.state));
  if (plate.popularity_rank) meta.push(`#${plate.popularity_rank}`);
  return meta.join(" · ");
}

/** "2 of 6 found", "All found", "None found yet". */
export function statusLabel(stack: Pick<PlateStack, "found" | "total" | "status">): string {
  if (stack.status === "all") return "All found";
  if (stack.status === "none") return "None found yet";
  return `${stack.found} of ${stack.total} found`;
}
