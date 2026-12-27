import { useCallback, useState } from "react";

function isSnoozed(key: string, wait: number) {
  try {
    const at = Number(localStorage.getItem(key));
    return at > 0 && Date.now() - at < wait;
  } catch {
    return false;
  }
}

/** A reminder that stays away for `wait` milliseconds once it is dismissed. */
export function useSnooze(key: string, wait: number) {
  const [snoozed, setSnoozed] = useState(() => isSnoozed(key, wait));
  const snooze = useCallback(() => {
    setSnoozed(true);
    try {
      localStorage.setItem(key, String(Date.now()));
    } catch {
      // storage disabled: dismissed for this visit only
    }
  }, [key]);
  return { snoozed, snooze };
}
