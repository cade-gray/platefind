import { codeForState } from "../data/states";
import type { BoardPlate } from "../types";
import { plateTitle, type PlateStack } from "./stacks";

/** A plate the search found, and the words on it that matched. */
export interface PlateHit {
  plate: BoardPlate;
  /** What to show as the reason, with the match at [start, end). */
  text: string;
  start: number;
  end: number;
}

export interface RegionMatch {
  stack: PlateStack;
  /** "name": the region is called this. "plates": something on its plates is. */
  by: "name" | "plates";
  /** The plates that matched, best first; empty when the whole region did. */
  hits: PlateHit[];
}

type Ranked<T> = T & { rank: number };

/** Below this, nearly every region has a plate with those letters on it somewhere. */
const MIN_PLATE_NEEDLE = 3;
/** How much text to keep in front of a match when it is cut short. */
const LEAD = 16;

/**
 * Lowercase, no accents, straight quotes, so "mexico" finds "México" and a
 * phone's curly apostrophe finds a typed one. Each character stays one
 * character, so a position here is the same position in the original.
 */
function fold(text: string): string {
  const lower = text.toLowerCase();
  if (!/[\u0080-\uffff]/.test(lower)) return lower;
  return lower.normalize("NFD").replace(/\p{M}/gu, "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
}

/** Where `needle` is in folded `text`, preferring the start of a word. */
function locate(text: string, needle: string): { at: number; word: boolean } | null {
  const first = text.indexOf(needle);
  for (let at = first; at !== -1; at = text.indexOf(needle, at + 1)) {
    if (at === 0 || !/[\p{L}\p{N}]/u.test(text[at - 1])) return { at, word: true };
  }
  return first === -1 ? null : { at: first, word: false };
}

/** 0 the whole name, 1 its start, 2 the start of a later word, 3 anywhere. */
function nameRank(name: string, needle: string): number | null {
  const text = fold(name);
  if (text === needle) return 0;
  const found = locate(text, needle);
  if (!found) return null;
  return found.at === 0 ? 1 : found.word ? 2 : 3;
}

/** Start the text a word or two before the match, so a one-line row still shows it. */
export function clipLead(hit: PlateHit): PlateHit {
  if (hit.start <= LEAD) return hit;
  const space = hit.text.indexOf(" ", hit.start - LEAD);
  const from = space !== -1 && space < hit.start ? space + 1 : hit.start;
  const shift = 1 - from; // the ellipsis adds one
  return { ...hit, text: `…${hit.text.slice(from)}`, start: hit.start + shift, end: hit.end + shift };
}

/** A plate's name outranks its description, and whole words outrank parts of one. */
function plateHit(plate: BoardPlate, needle: string): Ranked<PlateHit> | null {
  const design = plate.design_name.normalize("NFC");
  const inDesign = locate(fold(design), needle);
  if (inDesign) {
    const { at, word } = inDesign;
    return { plate, text: design, start: at, end: at + needle.length, rank: word ? 0 : 1 };
  }
  const description = (plate.design_description ?? "").normalize("NFC");
  const inDescription = locate(fold(description), needle);
  if (!inDescription) return null;
  const { at, word } = inDescription;
  return { ...clipLead({ plate, text: description, start: at, end: at + needle.length }), rank: word ? 2 : 3 };
}

const byRank = <T extends { rank: number }>(list: T[]) => list.sort((a, b) => a.rank - b.rank);

function plateMatch(stack: PlateStack, needle: string): Ranked<RegionMatch> | null {
  const hits = byRank(stack.plates.map((plate) => plateHit(plate, needle)).filter((hit) => hit !== null));
  return hits.length ? { stack, by: "plates", hits, rank: hits[0].rank } : null;
}

/** A region called this, by name or abbreviation ("tx", "pei", "washington dc"). */
function nameMatch(stack: PlateStack, needle: string, code: string | null): Ranked<RegionMatch> | null {
  const rank = code && stack.code === code ? 0 : nameRank(stack.name, needle);
  if (rank !== null) return { stack, by: "name", hits: [], rank };
  if (!stack.misc) return null;
  // Guam and the rest have no row of their own, so their shared one says which it is.
  const hits: Ranked<PlateHit>[] = [];
  for (const plate of stack.plates) {
    const title = plateTitle(stack, plate).normalize("NFC");
    const ranks = [plate.code && plate.code === code ? 0 : null, nameRank(title, needle), nameRank(plate.state, needle)];
    const best = ranks.filter((value) => value !== null);
    if (!best.length) continue;
    const at = locate(fold(title), needle)?.at;
    hits.push({ plate, text: title, start: at ?? 0, end: at === undefined ? 0 : at + needle.length, rank: Math.min(...best) });
  }
  byRank(hits);
  return hits.length ? { stack, by: "name", hits, rank: hits[0].rank } : null;
}

/** What is left of "texas bluebonnet" once the region's name is taken off either end. */
function withoutName(needle: string, name: string): string | null {
  const region = fold(name);
  if (needle.startsWith(`${region} `)) return needle.slice(region.length).trim();
  if (needle.endsWith(` ${region}`)) return needle.slice(0, -region.length).trim();
  return null;
}

/**
 * The regions a search finds: those called it first, then those with it on a
 * plate. An empty search is every region, in order.
 */
export function searchRegions(stacks: PlateStack[], query: string): RegionMatch[] {
  const needle = fold(query.trim().replace(/\s+/g, " "));
  if (!needle) return stacks.map((stack) => ({ stack, by: "name", hits: [] }));

  const code = codeForState(needle);
  const named = byRank(stacks.map((stack) => nameMatch(stack, needle, code)).filter((match) => match !== null));
  if (named.length && needle.length < MIN_PLATE_NEEDLE) return named;

  const isNamed = new Set(named.map((match) => match.stack.key));
  const onPlates: Ranked<RegionMatch>[] = [];
  for (const stack of stacks) {
    if (isNamed.has(stack.key)) continue;
    // Only once no region has the whole name: "west virginia" is not Virginia's "west".
    const rest = named.length ? null : withoutName(needle, stack.name);
    const both = rest ? plateMatch(stack, rest) : null;
    const match = both ? { ...both, rank: -1 } : plateMatch(stack, needle);
    if (match) onPlates.push(match);
  }
  return [...named, ...byRank(onPlates)];
}
