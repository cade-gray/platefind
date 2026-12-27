import { Modal } from "./Modal";
import { WarningIcon } from "./Icons";

interface ConfirmResetProps {
  open: boolean;
  count: number;
  /** Signed in, so the reset syncs to the account and its other devices. */
  synced: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Clearing the board is destructive, so it asks first — every time. */
export function ConfirmReset({ open, count, synced, onCancel, onConfirm }: ConfirmResetProps) {
  return (
    <Modal open={open} onClose={onCancel} labelledBy="reset-title" showClose={false}>
      <div className="flex size-12 items-center justify-center rounded-xl border border-danger-line bg-danger-soft text-danger">
        <WarningIcon size={24} />
      </div>
      <h2 id="reset-title" className="mt-4 text-[22px] font-bold">
        Are you sure you want to reset?
      </h2>
      <p className="mt-2.5 text-[14.5px] leading-relaxed text-ink-2">
        This wipes {count > 0 && `${count === 1 ? "the 1 plate" : `all ${count} plates`} in your passport and `}every trip
        {synced ? ", here and on every device signed in to your account" : " on this device"}. There is no undo. To start a fresh board for a drive, start a new trip instead.
      </p>
      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={onCancel}
          className="flex h-12 grow items-center justify-center rounded-lg border border-line-2 bg-surface px-4 text-[15px] font-semibold transition-colors hover:bg-surface-2"
        >
          Keep my passport
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="flex h-12 grow items-center justify-center rounded-lg border border-danger-line bg-danger-soft px-4 text-[15px] font-semibold text-danger transition-colors hover:border-danger hover:bg-danger hover:text-white"
        >
          Yes, reset
        </button>
      </div>
    </Modal>
  );
}
