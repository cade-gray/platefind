import { CANADA_VIEWBOX, PEI_ANCHOR, PROVINCE_PATHS } from "../data/canadaMap";
import { shapeLabel } from "../lib/shapeLabel";
import { MapShapes } from "./MapShapes";

type CanadaMapProps = Omit<Parameters<typeof MapShapes>[0], "paths">;

/**
 * Prince Edward Island is a sliver at this scale, so like the small US states
 * it also gets a tag out in the Atlantic. The tag is drawn large in map units
 * because this map is never cropped: on a phone the whole 1000-unit board
 * shrinks to about a third, and the tag still needs to be a fingertip wide.
 */
const PE_BOX = { x: 846, y: 650, w: 144, h: 70 };

export function CanadaMap({ found, complete, fresh, nearby, available, onSelect }: CanadaMapProps) {
  const { width, height } = CANADA_VIEWBOX;
  const tappable = available.has("PE");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      // Canada is much taller than it is wide next to the US board; cap the
      // height on big screens so the card doesn't tower over the list.
      className="mx-auto block h-auto max-h-[600px] w-full"
      role="group"
      aria-label="Map of Canada's provinces and territories showing which plates you have found"
    >
      <MapShapes paths={PROVINCE_PATHS} found={found} complete={complete} fresh={fresh} nearby={nearby} available={available} onSelect={onSelect} />

      <g
        className="callout"
        data-found={found.has("PE")}
        data-complete={complete?.has("PE") ?? false}
        onClick={tappable ? () => onSelect("PE") : undefined}
        style={{ cursor: tappable ? "pointer" : "default" }}
        role="button"
        tabIndex={tappable ? 0 : -1}
        aria-label={shapeLabel("PE", found, available, complete)}
        onKeyDown={(event) => {
          if (!tappable) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelect("PE");
          }
        }}
      >
        <title>{shapeLabel("PE", found, available, complete)}</title>
        <line
          className="callout-line"
          x1={PEI_ANCHOR[0]}
          y1={PEI_ANCHOR[1]}
          x2={PE_BOX.x + PE_BOX.w / 2}
          y2={PE_BOX.y}
          style={{ strokeWidth: 2 }}
        />
        <rect className="callout-box" x={PE_BOX.x} y={PE_BOX.y} width={PE_BOX.w} height={PE_BOX.h} rx={12} />
        <text
          className="callout-label"
          x={PE_BOX.x + PE_BOX.w / 2}
          y={PE_BOX.y + PE_BOX.h / 2}
          style={{ fontSize: 36 }}
        >
          PE
        </text>
      </g>
    </svg>
  );
}
