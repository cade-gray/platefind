import { useMediaQuery } from "../hooks/useMediaQuery";
import { STATE_PATHS } from "../data/usMap";
import { shapeLabel } from "../lib/shapeLabel";
import { MapShapes } from "./MapShapes";

type UsMapProps = Omit<Parameters<typeof MapShapes>[0], "paths">;

/**
 * Eight states are too small to hit on a real map, so they also get a labelled
 * tag out in the Atlantic on a leader line. Anchors are the projected centroids
 * from the same build step that generated the paths.
 */
const CALLOUTS: Array<{ code: string; from: [number, number]; y: number }> = [
  { code: "VT", from: [778.7, 136.5], y: 128 },
  { code: "NH", from: [794.7, 139.7], y: 158 },
  { code: "MA", from: [798.4, 166.4], y: 188 },
  { code: "RI", from: [804.3, 176.1], y: 218 },
  { code: "CT", from: [789.1, 181.4], y: 248 },
  { code: "NJ", from: [768.9, 214.2], y: 278 },
  { code: "DE", from: [762.2, 239.0], y: 308 },
  { code: "DC", from: [741.0, 245.6], y: 338 },
];

const CALLOUT_X = 910;
const CALLOUT_W = 62;
const CALLOUT_H = 26;

export function UsMap({ found, complete, fresh, nearby, available, onSelect }: UsMapProps) {
  // Below tablet width the callout tags would render at about four pixels of
  // type, so the map crops to the mainland and the list handles the small ones.
  const roomForCallouts = useMediaQuery("(min-width: 768px)");
  const width = roomForCallouts ? 1000 : 870;

  return (
    <svg
      viewBox={`0 0 ${width} 560`}
      className="block h-auto w-full"
      role="group"
      aria-label="Map of the United States showing which plates you have found"
    >
      <MapShapes paths={STATE_PATHS} found={found} complete={complete} fresh={fresh} nearby={nearby} available={available} onSelect={onSelect} />

      {roomForCallouts && (
        <g>
          <text x={CALLOUT_X + CALLOUT_W / 2} y={96} className="fill-ink-3 text-[10px] font-bold tracking-[0.11em]" textAnchor="middle">
            SMALL STATES
          </text>
          {CALLOUTS.map(({ code, from, y }) => (
            <g
              key={code}
              className="callout"
              data-found={found.has(code)}
              data-complete={complete?.has(code) ?? false}
              data-fresh={fresh?.has(code) ?? false}
              onClick={available.has(code) ? () => onSelect(code) : undefined}
              style={{ cursor: available.has(code) ? "pointer" : "default" }}
            >
              <title>{shapeLabel(code, found, available, complete)}</title>
              <line className="callout-line" x1={from[0]} y1={from[1]} x2={CALLOUT_X} y2={y} />
              <rect
                className="callout-box"
                x={CALLOUT_X}
                y={y - CALLOUT_H / 2}
                width={CALLOUT_W}
                height={CALLOUT_H}
                rx={7}
              />
              <text className="callout-label" x={CALLOUT_X + CALLOUT_W / 2} y={y}>
                {code}
              </text>
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
