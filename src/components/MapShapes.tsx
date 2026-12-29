import { shapeLabel } from "../lib/shapeLabel";

export interface MapShapesProps {
  /** Code -> SVG path, already projected into the map's viewBox. */
  paths: Record<string, string>;
  /** Code -> SVG transform, for shapes a layout moves from where they were projected. */
  transforms?: Record<string, string>;
  /** Codes with at least one plate spotted. */
  found: Set<string>;
  /** Codes with every plate in their stack spotted. */
  complete?: Set<string>;
  /** Codes whose plate on this trip is a first for your passport. */
  fresh?: Set<string>;
  /** Codes the app thinks are around you right now. */
  nearby?: Set<string>;
  /** Codes that exist in the plate list — anything else is not clickable. */
  available: Set<string>;
  /** Opens that state or province's stack of plates. */
  onSelect: (code: string) => void;
}

/**
 * One tappable shape per state or province. Shared by every map so they
 * behave identically: tap or Enter/Space opens its stack, plates missing from
 * the list are dimmed and inert, and "nearby" gets its own highlight.
 */
export function MapShapes({ paths, transforms, found, complete, fresh, nearby, available, onSelect }: MapShapesProps) {
  return (
    <g>
      {/* Partly found places get diagonal stripes over their green, so they read
          apart from fully found ones without relying on color. Only one map is
          on screen at a time, so a fixed id is safe; callouts reuse it too. */}
      <defs>
        <pattern id="partial-hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect className="hatch-bg" width="14" height="14" />
          <line className="hatch-line" x1="0" y1="0" x2="0" y2="14" />
        </pattern>
      </defs>
      {Object.keys(paths).map((code) => (
        <path
          key={code}
          className="state-shape"
          d={paths[code]}
          transform={transforms?.[code]}
          data-found={found.has(code)}
          data-complete={complete?.has(code) ?? false}
          data-fresh={fresh?.has(code) ?? false}
          data-nearby={nearby?.has(code) ?? false}
          onClick={available.has(code) ? () => onSelect(code) : undefined}
          style={available.has(code) ? undefined : { cursor: "default", opacity: 0.55 }}
          role="button"
          tabIndex={available.has(code) ? 0 : -1}
          aria-label={shapeLabel(code, found, available, complete)}
          onKeyDown={(event) => {
            if (!available.has(code)) return;
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onSelect(code);
            }
          }}
        >
          <title>{shapeLabel(code, found, available, complete)}</title>
        </path>
      ))}
    </g>
  );
}
