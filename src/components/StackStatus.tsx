import { CheckIcon } from "./Icons";
import type { PlateStack } from "../lib/stacks";

interface StackStatusProps {
  stack: Pick<PlateStack, "found" | "total" | "status">;
  /** Tiles in the desktop grid use the smaller size. */
  size?: "sm" | "md";
}

const RADIUS = 7.5;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * The mark beside a state's name: a grey ring when nothing is found, a ring
 * filling with green as plates are found, and a green "All found" check once
 * every plate in the stack is.
 */
export function StackStatus({ stack, size = "md" }: StackStatusProps) {
  const icon = size === "sm" ? 16 : 20;

  if (stack.status === "all") {
    return (
      <span
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-accent-line bg-accent-soft font-display font-bold text-accent ${
          size === "sm" ? "h-6 pl-0.5 pr-2 text-[12px]" : "h-7 pl-1 pr-2.5 text-[13px]"
        }`}
      >
        <span
          className="flex shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink"
          style={{ width: icon, height: icon }}
        >
          <CheckIcon size={icon * 0.62} />
        </span>
        All found
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 font-display font-bold tabular-nums ${
        size === "sm" ? "text-[12.5px]" : "text-sm"
      } ${stack.status === "none" ? "text-ink-2" : "text-ink"}`}
    >
      <svg width={icon} height={icon} viewBox="0 0 20 20" aria-hidden="true">
        <circle
          cx="10"
          cy="10"
          r={RADIUS}
          fill="none"
          strokeWidth="3"
          className={stack.status === "none" ? "stroke-line-2" : "stroke-surface-3"}
        />
        {stack.status === "some" && (
          <circle
            cx="10"
            cy="10"
            r={RADIUS}
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            className="stroke-accent"
            strokeDasharray={`${(CIRCUMFERENCE * stack.found) / stack.total} ${CIRCUMFERENCE}`}
            transform="rotate(-90 10 10)"
          />
        )}
      </svg>
      {stack.found}/{stack.total}
    </span>
  );
}
