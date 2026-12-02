import { PlateArt } from "./PlateArt";
import type { BoardPlate } from "../types";

/**
 * A plate at whatever width its box gives it, always 2:1. Draws the API's
 * artwork, or a colour card in the state's plate colours while a design has
 * no SVG yet.
 */
export function PlateFace({ plate, className = "" }: { plate: BoardPlate; className?: string }) {
  if (plate.svg_code) {
    return <PlateArt svg={plate.svg_code} className={`aspect-[2/1] w-full overflow-hidden ${className}`} />;
  }
  return (
    <div
      className={`flex aspect-[2/1] w-full flex-col items-center justify-center gap-1 rounded-[5%/10%] px-[6%] ${className}`}
      style={{ background: plate.face, border: `1.5px solid ${plate.edge}`, color: plate.ink }}
    >
      <span className="text-[min(3.4cqw,13px)] font-bold uppercase tracking-[0.16em]">{plate.state}</span>
      <span className="text-center font-display text-[min(6cqw,24px)] font-bold leading-tight">
        {plate.design_name}
      </span>
    </div>
  );
}
