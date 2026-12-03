import { HAWAII_INSET, NORTH_AMERICA_PATHS, NORTH_AMERICA_VIEWBOX } from "../data/northAmericaMap";
import { MapShapes } from "./MapShapes";

type NorthAmericaMapProps = Omit<Parameters<typeof MapShapes>[0], "paths">;

/**
 * All three countries on one board, for seeing the whole trip at a glance. It
 * has no callout tags: at this scale the smallest states are specks, so the
 * single-country views, with their tags, are where you go to tap those.
 */
export function NorthAmericaMap({ found, complete, fresh, nearby, available, onSelect }: NorthAmericaMapProps) {
  const { width, height } = NORTH_AMERICA_VIEWBOX;
  const { x, y, w, h } = HAWAII_INSET;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      // Taller than it is wide once the Arctic is in; cap it on big screens
      // like the Canada board so the card doesn't tower over the list.
      className="mx-auto block h-auto max-h-[640px] w-full"
      role="group"
      aria-label="Map of the United States, Canada and Mexico showing which plates you have found"
    >
      <rect className="map-inset" x={x} y={y} width={w} height={h} rx={10} />
      <MapShapes paths={NORTH_AMERICA_PATHS} found={found} complete={complete} fresh={fresh} nearby={nearby} available={available} onSelect={onSelect} />
    </svg>
  );
}
