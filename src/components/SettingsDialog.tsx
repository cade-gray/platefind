import type { ReactNode } from "react";
import { HeadlightToggle } from "./HeadlightToggle";
import { RefreshIcon } from "./Icons";
import { Modal } from "./Modal";
import type { Theme } from "../types";

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  theme: Theme;
  onToggleTheme: () => void;
  /** The sign-in and sync card. */
  sync: ReactNode;
  /** Asks first; nothing is cleared from here. */
  onReset: () => void;
  /** There is something to reset. */
  canReset: boolean;
}

/** Appearance, the account, and starting over. */
export function SettingsDialog({ open, onClose, theme, onToggleTheme, sync, onReset, canReset }: SettingsDialogProps) {
  return (
    <Modal open={open} onClose={onClose} labelledBy="settings-title">
      <h2 id="settings-title" className="pr-12 text-2xl font-bold leading-[44px] sm:-mt-3">
        Settings
      </h2>

      <div className="mt-5 flex flex-col gap-3">
        <section className="flex items-center justify-between gap-4 rounded-3xl border border-line bg-surface px-5 py-4">
          <div>
            <h3 className="text-[17px] font-bold">Dark mode</h3>
            <p className="mt-0.5 text-[13.5px] text-ink-2">{theme === "dark" ? "Headlights on" : "Headlights off"}</p>
          </div>
          <HeadlightToggle theme={theme} onToggle={onToggleTheme} width={72} height={44} />
        </section>

        {sync}

        <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
          <div>
            <h3 className="text-[17px] font-bold">Start over</h3>
            <p className="mt-1 text-[13.5px] text-ink-2">
              {canReset ? "Clears every plate you’ve found and every trip." : "Nothing to clear: no plates found and no trips yet."}
            </p>
          </div>
          <button
            type="button"
            onClick={onReset}
            disabled={!canReset}
            className="flex h-11 items-center justify-center gap-2 self-start rounded-xl border border-danger-line bg-danger-soft px-4 text-sm font-semibold text-danger transition-colors hover:border-danger hover:bg-danger hover:text-white disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-danger-line disabled:hover:bg-danger-soft disabled:hover:text-danger"
          >
            <RefreshIcon />
            Reset passport and trips
          </button>
        </section>
      </div>
    </Modal>
  );
}
