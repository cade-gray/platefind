import type { PlateHit } from "../lib/search";

/** The words a search matched on a plate, with the match itself picked out. */
export function MatchText({ hit }: { hit: PlateHit }) {
  return (
    <>
      {hit.text.slice(0, hit.start)}
      <mark className="rounded-[3px] bg-accent-soft font-bold text-ink">{hit.text.slice(hit.start, hit.end)}</mark>
      {hit.text.slice(hit.end)}
    </>
  );
}
