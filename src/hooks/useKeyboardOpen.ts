import { useEffect, useState } from "react";

/** Growth that means the keyboard closed, not that a browser toolbar moved. */
const CLOSED_BY_PX = 100;

/** Every input in the app takes text; one that doesn't would need leaving out. */
const isTextField = (element: Element | null) => Boolean(element?.matches("input, textarea"));

/**
 * Whether a touch device's on-screen keyboard is up.
 *
 * No event says so directly. Focusing a text field is the earliest sign, in time
 * to act before the keyboard slides in. But Android's back gesture closes the
 * keyboard and leaves the field focused, so a viewport that grows back counts as
 * closed, and one that shrinks again as reopened.
 */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const viewport = window.visualViewport;
    // Undo pinch zoom, which shrinks the visual viewport with no keyboard.
    const height = () => (viewport ? viewport.height * viewport.scale : window.innerHeight);
    let width = window.innerWidth;
    /** The shortest the viewport has been since the field took focus. */
    let lowest = height();

    const onFocusIn = () => {
      lowest = height();
      setOpen(isTextField(document.activeElement) && window.matchMedia("(pointer: coarse)").matches);
    };
    const onFocusOut = () => setOpen(false);
    const onResize = () => {
      if (!isTextField(document.activeElement)) return setOpen(false);
      // Turning the phone changes the height for its own reasons: start over.
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        lowest = height();
        return;
      }
      lowest = Math.min(lowest, height());
      setOpen(window.matchMedia("(pointer: coarse)").matches && height() - lowest < CLOSED_BY_PX);
    };

    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    viewport?.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      viewport?.removeEventListener("resize", onResize);
    };
  }, []);

  return open;
}
