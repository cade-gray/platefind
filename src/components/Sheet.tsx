import { useEffect, useRef, type ReactNode } from "react";

interface SheetProps {
  onClose: () => void;
  labelledBy: string;
  children: ReactNode;
}

/** A glass sheet that rises from the bottom of a phone screen. */
export function Sheet({ onClose, labelledBy, children }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/50" onClick={onClose}>
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onClick={(event) => event.stopPropagation()}
        className="glass glass-solid relative max-h-[90dvh] w-full overflow-y-auto rounded-t-[28px] px-4 pb-[calc(24px+env(safe-area-inset-bottom))] pt-2.5 outline-none"
        style={{ animation: "sheet-up .32s cubic-bezier(.2,.8,.2,1)" }}
      >
        <div className="mx-auto mb-3 h-[5px] w-10 rounded-full bg-ink-3/50" aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}
