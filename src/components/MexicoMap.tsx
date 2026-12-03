import type { KeyboardEvent } from "react";
import { MEXICO_PATHS, MEXICO_SMALL_ANCHORS, MEXICO_VIEWBOX } from "../data/mexicoMap";
import { shapeLabel } from "../lib/shapeLabel";
import { MapShapes } from "./MapShapes";

type MexicoMapProps = Omit<Parameters<typeof MapShapes>[0], "paths">;

/**
 * Where each small state's tag sits. The west pair goes out in the Pacific and
 * the four central states in the open Gulf, so no leader line crosses another.
 * Tags are drawn large in map units because this board is never cropped: on a
 * phone it shrinks to about a third, and a tag still has to take a fingertip.
 */
const TAGS: Array<{ code: string; x: number; y: number }> = [
  { code: "AGU", x: 176, y: 396 },
  { code: "COL", x: 176, y: 476 },
  { code: "QUE", x: 690, y: 186 },
  { code: "TLA", x: 836, y: 186 },
  { code: "CMX", x: 690, y: 266 },
  { code: "MOR", x: 836, y: 266 },
];
const TAG_W = 132;
const TAG_H = 64;

export function MexicoMap({ found, complete, fresh, nearby, available, onSelect }: MexicoMapProps) {
  const { width, height } = MEXICO_VIEWBOX;
  const keyToggle = (code: string) => (event: KeyboardEvent) => {
    if (!available.has(code)) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(code);
    }
  };

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="mx-auto block h-auto max-h-[600px] w-full"
      role="group"
      aria-label="Map of Mexico's states showing which plates you have found"
    >
      <MapShapes paths={MEXICO_PATHS} found={found} complete={complete} fresh={fresh} nearby={nearby} available={available} onSelect={onSelect} />

      {TAGS.map(({ code, x, y }) => {
        const [ax, ay] = MEXICO_SMALL_ANCHORS[code];
        const tappable = available.has(code);
        // leader from the state to the nearest edge of its tag
        const tx = ax < x ? x : x + TAG_W;
        return (
          <g
            key={code}
            className="callout"
            data-found={found.has(code)}
            data-complete={complete?.has(code) ?? false}
            onClick={tappable ? () => onSelect(code) : undefined}
            style={{ cursor: tappable ? "pointer" : "default" }}
            role="button"
            tabIndex={tappable ? 0 : -1}
            aria-label={shapeLabel(code, found, available, complete)}
            onKeyDown={keyToggle(code)}
          >
            <title>{shapeLabel(code, found, available, complete)}</title>
            <line className="callout-line" x1={ax} y1={ay} x2={tx} y2={y + TAG_H / 2} style={{ strokeWidth: 1.6 }} />
            <circle cx={ax} cy={ay} r={3.5} className="callout-dot" />
            <rect className="callout-box" x={x} y={y} width={TAG_W} height={TAG_H} rx={10} />
            <text className="callout-label" x={x + TAG_W / 2} y={y + TAG_H / 2} style={{ fontSize: 32 }}>
              {code}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
