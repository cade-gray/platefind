import { placeName } from "../data/states";

/** Hover/title text for a map shape or its callout tag. */
export function shapeLabel(code: string, found: Set<string>, available: Set<string>): string {
  const name = placeName(code);
  if (!available.has(code)) return `${name} — not in the plate list`;
  return found.has(code) ? `${name} — found, tap to unmark` : `${name} — not found yet`;
}
