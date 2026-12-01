import { shapeLabel } from "../lib/shapeLabel";

export interface MapShapesProps {
  /** Code -> SVG path, already projected into the map's viewBox. */
  paths: Record<string, string>;
  /** Codes already spotted. */
  found: Set<string>;
  /** Codes the app thinks are around you right now. */
  nearby?: Set<string>;
  /** Codes that exist in the plate list — anything else is not clickable. */
  available: Set<string>;
  onToggle: (code: string) => void;
}

/**
 * One tappable shape per state or province. Shared by the US and Canada maps
 * so they behave identically: tap or Enter/Space toggles, plates missing from
 * the list are dimmed and inert, and "nearby" gets its own highlight.
 */
export function MapShapes({ paths, found, nearby, available, onToggle }: MapShapesProps) {
  return (
    <g>
      {Object.keys(paths).map((code) => (
        <path
          key={code}
          className="state-shape"
          d={paths[code]}
          data-found={found.has(code)}
          data-nearby={nearby?.has(code) ?? false}
          onClick={available.has(code) ? () => onToggle(code) : undefined}
          style={available.has(code) ? undefined : { cursor: "default", opacity: 0.55 }}
          role="button"
          tabIndex={available.has(code) ? 0 : -1}
          aria-pressed={found.has(code)}
          onKeyDown={(event) => {
            if (!available.has(code)) return;
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onToggle(code);
            }
          }}
        >
          <title>{shapeLabel(code, found, available)}</title>
        </path>
      ))}
    </g>
  );
}
