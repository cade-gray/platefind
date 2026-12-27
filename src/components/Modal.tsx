import { useEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "./Icons";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  children: ReactNode;
  /** Hide the corner close button when the dialog's own buttons cover it. */
  showClose?: boolean;
}

export function Modal({ open, onClose, labelledBy, children, showClose = true }: ModalProps) {
  const panel = useRef<HTMLDivElement>(null);
  // Kept in a ref so a parent re-render, which makes a new onClose, does not
  // rerun the effect and pull focus off the control being used.
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[3px] sm:items-center"
      onClick={onClose}
    >
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="glass glass-solid relative max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] p-6 outline-none sm:max-w-[560px] sm:rounded-2xl sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        {showClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-5 top-5 flex size-11 items-center justify-center rounded-full bg-surface-3 text-ink-2 transition-colors hover:bg-line-2 hover:text-ink"
          >
            <CloseIcon />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}
