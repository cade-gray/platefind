import { useEffect, useRef, type ReactNode } from "react";
import { useScrollLock } from "../hooks/useScrollLock";

interface SheetProps {
  onClose: () => void;
  labelledBy: string;
  children: ReactNode;
}

/** How far (px) the sheet must be dragged down before letting go closes it. */
const CLOSE_DISTANCE = 120;
/** A quick flick (px/ms) closes the sheet even when it hasn't travelled far. */
const CLOSE_VELOCITY = 0.6;
/** Movement (px) before a touch on the content commits to dragging or scrolling. */
const SLOP = 6;

/** A glass sheet that rises from the bottom of a phone screen and can be dragged down to close. */
export function Sheet({ onClose, labelledBy, children }: SheetProps) {
  const backdrop = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  // Kept in a ref so a parent re-render, which makes a new onClose, does not
  // rerun the effects and pull focus off the control being used.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useScrollLock();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current();
    };
    document.addEventListener("keydown", onKey);
    panel.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Drag-to-dismiss. The grabber always drags; the rest of the sheet only drags
  // when it is already scrolled to the top and the finger moves down, so scrolling
  // the plate list keeps working as before.
  useEffect(() => {
    const el = panel.current;
    const grip = handle.current;
    const shade = backdrop.current;
    if (!el || !grip || !shade) return;

    let startY = 0;
    let lastY = 0;
    let lastT = 0;
    let velocity = 0;
    // null = undecided, true = dragging the sheet, false = letting the content scroll
    let dragging: boolean | null = null;
    let fromHandle = false;
    let closing = false;

    const place = (offset: number, animate: boolean) => {
      const transition = animate ? "transform .24s cubic-bezier(.2,.8,.2,1)" : "none";
      el.style.transition = transition;
      el.style.transform = offset ? `translateY(${offset}px)` : "";
      // fade the dimming, not the backdrop element: the sheet lives inside it
      shade.style.transition = animate ? "background-color .24s ease" : "none";
      shade.style.backgroundColor = offset
        ? `rgb(0 0 0 / ${50 * Math.max(0, 1 - offset / el.offsetHeight)}%)`
        : "";
    };

    const begin = (y: number, onHandle: boolean) => {
      if (closing) return;
      startY = lastY = y;
      lastT = performance.now();
      velocity = 0;
      fromHandle = onHandle;
      dragging = onHandle ? true : null;
      // the opening animation would otherwise override the inline transform
      el.style.animation = "none";
    };

    const move = (y: number): boolean => {
      if (closing || dragging === false) return false;
      const dy = y - startY;
      if (dragging === null) {
        if (Math.abs(dy) < SLOP) return false;
        dragging = dy > 0 && el.scrollTop <= 0;
        if (!dragging) return false;
      }
      const now = performance.now();
      if (now > lastT) velocity = (y - lastY) / (now - lastT);
      lastY = y;
      lastT = now;
      place(Math.max(0, dy), false);
      return true;
    };

    const end = () => {
      if (dragging !== true || closing) {
        dragging = null;
        return;
      }
      dragging = null;
      const dy = Math.max(0, lastY - startY);
      if (dy > CLOSE_DISTANCE || (dy > SLOP && velocity > CLOSE_VELOCITY)) {
        closing = true;
        place(el.offsetHeight + 40, true);
        window.setTimeout(() => close.current(), 200);
      } else {
        place(0, true);
      }
    };

    // Touch on the sheet body (the grabber is handled by pointer events below).
    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1 || grip.contains(event.target as Node)) return;
      begin(event.touches[0].clientY, false);
    };
    const onTouchMove = (event: TouchEvent) => {
      if (fromHandle) return;
      // cancelable is false once the browser has already started a native scroll
      if (move(event.touches[0].clientY) && event.cancelable) event.preventDefault();
    };
    const onTouchEnd = () => {
      if (!fromHandle) end();
    };

    // Pointer on the grabber: works for touch and mouse alike.
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      grip.setPointerCapture(event.pointerId);
      begin(event.clientY, true);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (fromHandle && grip.hasPointerCapture(event.pointerId)) move(event.clientY);
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!fromHandle) return;
      if (grip.hasPointerCapture(event.pointerId)) grip.releasePointerCapture(event.pointerId);
      end();
      fromHandle = false;
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
    grip.addEventListener("pointerdown", onPointerDown);
    grip.addEventListener("pointermove", onPointerMove);
    grip.addEventListener("pointerup", onPointerUp);
    grip.addEventListener("pointercancel", onPointerUp);
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      grip.removeEventListener("pointerdown", onPointerDown);
      grip.removeEventListener("pointermove", onPointerMove);
      grip.removeEventListener("pointerup", onPointerUp);
      grip.removeEventListener("pointercancel", onPointerUp);
    };
  }, []);

  return (
    <div ref={backdrop} className="fixed inset-0 z-40 flex items-end bg-black/50" onClick={onClose}>
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onClick={(event) => event.stopPropagation()}
        className="glass glass-solid relative max-h-[90dvh] w-full overflow-y-auto overscroll-contain rounded-t-[28px] px-4 pb-[calc(24px+env(safe-area-inset-bottom))] outline-none"
        style={{ animation: "sheet-up .32s cubic-bezier(.2,.8,.2,1)" }}
      >
        {/* a generous hit area around the grabber so it is easy to catch */}
        <div
          ref={handle}
          className="-mx-4 flex cursor-grab touch-none justify-center pb-3 pt-2.5 active:cursor-grabbing"
          aria-hidden="true"
        >
          <div className="h-[5px] w-10 rounded-full bg-ink-3/50" />
        </div>
        {children}
      </div>
    </div>
  );
}
