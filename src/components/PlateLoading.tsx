import { loadedPercent, loadedShare, type PlateProgress } from "../lib/plateProgress";

interface LoadRingProps {
  progress: PlateProgress | null;
  size?: number;
  /** Ring thickness, in the same pixels as `size`. */
  thickness?: number;
  className?: string;
}

/**
 * A ring that fills as plates arrive, and spins while there is nothing to
 * measure. Decorative: whatever sits beside it says the same thing in words.
 */
export function LoadRing({ progress, size = 18, thickness = 2.5, className = "" }: LoadRingProps) {
  const share = loadedShare(progress);
  const radius = (size - thickness) / 2;
  const around = 2 * Math.PI * radius;
  const circle = { cx: size / 2, cy: size / 2, r: radius, fill: "none", strokeWidth: thickness };

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className={`shrink-0 ${share === null ? "animate-spin motion-reduce:animate-none" : ""} ${className}`}
    >
      <circle {...circle} className="stroke-line-2" />
      <circle
        {...circle}
        strokeLinecap="round"
        className="stroke-accent transition-[stroke-dashoffset] duration-200"
        strokeDasharray={around}
        strokeDashoffset={around * (1 - Math.max(0.03, share ?? 0.25))}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

/** The first load, when there is no saved list to show in the meantime. */
export function PlateLoading({ progress }: { progress: PlateProgress | null }) {
  const loaded = progress?.loaded ?? 0;
  const total = progress?.total ?? null;
  const percent = loadedPercent(progress);

  return (
    <div className="flex items-center gap-3.5">
      <div
        className="relative flex size-14 shrink-0 items-center justify-center"
        role="progressbar"
        aria-label="Plates loaded"
        aria-valuemin={0}
        aria-valuemax={total ?? undefined}
        aria-valuenow={total ? loaded : undefined}
      >
        <LoadRing progress={progress} size={56} thickness={5} className="absolute inset-0" />
        {percent && <span className="font-display text-[13px] font-bold tabular-nums">{percent}</span>}
      </div>
      <div className="min-w-0">
        <p className="font-display text-[15px] font-bold">Loading plates</p>
        <p className="text-[12.5px] font-semibold tabular-nums text-ink-2">
          {loaded === 0
            ? "Getting the list…"
            : total
              ? `${loaded.toLocaleString()} of ${total.toLocaleString()}`
              : `${loaded.toLocaleString()} so far`}
        </p>
      </div>
    </div>
  );
}
