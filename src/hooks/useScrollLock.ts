import { useEffect } from "react";

/** How many open dialogs are holding the page still. */
let locks = 0;

/**
 * Keeps the page behind a dialog from scrolling while `active`. Dialogs stack (a
 * plate's details over its region's sheet) and React may clean them up in either
 * order, so they share one count: if each put back the overflow it found, the one
 * below could hand "hidden" to the page after both had closed, freezing it.
 */
export function useScrollLock(active = true) {
  useEffect(() => {
    if (!active) return;
    locks += 1;
    document.body.style.overflow = "hidden";
    return () => {
      locks -= 1;
      if (locks === 0) document.body.style.overflow = "";
    };
  }, [active]);
}
