import { placeName } from "../data/states";

/** Hover/title text for a map shape or its callout tag. */
export function shapeLabel(code: string, found: Set<string>, available: Set<string>, complete?: Set<string>): string {
  const name = placeName(code);
  if (!available.has(code)) return `${name}: not in the plate list`;
  if (complete?.has(code)) return `${name}: all found`;
  return found.has(code) ? `${name}: some plates found` : `${name}: none found yet`;
}
