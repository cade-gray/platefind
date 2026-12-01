import markUrl from "../assets/plate-mark.svg";

interface PlateMarkProps {
  className?: string;
}

/**
 * The PlateFind logo: the app icon (a plate with a check mark, "plate found")
 * beside the wordmark. The icon is the same file the favicon and home-screen
 * icons are generated from (scripts/build-icons.mjs), and it is small enough
 * that Vite inlines it, so the header still draws with no network.
 *
 * Both halves scale with the viewport so the header fits a 320px phone.
 */
export function PlateMark({ className = "" }: PlateMarkProps) {
  return (
    <div className={`flex items-center gap-[clamp(8px,2.2vw,11px)] ${className}`}>
      <img
        src={markUrl}
        alt=""
        aria-hidden="true"
        className="size-[clamp(30px,8.5vw,38px)] shrink-0 rounded-[24%] shadow-[0_1px_2px_rgba(0,0,0,0.18)]"
      />
      <span
        className="font-display font-bold leading-none tracking-[-0.025em] text-ink"
        style={{ fontSize: "clamp(20px, 5.6vw, 26px)" }}
      >
        Plate<span className="text-accent">Find</span>
      </span>
    </div>
  );
}
