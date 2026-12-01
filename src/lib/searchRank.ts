import type { BoardPlate } from "../types";

/**
 * How well a plate matches a search, lower is better, or `null` for no match.
 * The state name always outranks the design name, which outranks the
 * description, so typing "new" lists New Hampshire, New Jersey, … before a
 * plate whose slogan merely mentions "new".
 *
 *   0  state name is exactly the query          "ohio"
 *   1  state name starts with the query          "new" -> New York
 *   2  a word in the state name starts with it   "york" -> New York
 *   3  query appears anywhere in the state name  "ansa" -> Kansas
 *   4  design name matches
 *   5  design description matches
 *
 * `needle` must already be trimmed and lowercased.
 */
export function searchRank(plate: BoardPlate, needle: string): number | null {
  const state = plate.state.toLowerCase();
  if (state === needle) return 0;
  if (state.startsWith(needle)) return 1;
  if (state.split(/\s+/).some((word) => word.startsWith(needle))) return 2;
  if (state.includes(needle)) return 3;
  if (plate.design_name.toLowerCase().includes(needle)) return 4;
  if (plate.design_description.toLowerCase().includes(needle)) return 5;
  return null;
}
