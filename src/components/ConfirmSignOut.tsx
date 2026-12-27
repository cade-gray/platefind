import { WarningIcon } from "./Icons";
import { Modal } from "./Modal";

interface ConfirmSignOutProps {
  /** Changes that could not be uploaded; 0 keeps the prompt closed. */
  unsynced: number;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Signing out clears the device, so it asks first when that would lose something. */
export function ConfirmSignOut({ unsynced, onCancel, onConfirm }: ConfirmSignOutProps) {
  const one = unsynced === 1;
  return (
    <Modal open={unsynced > 0} onClose={onCancel} labelledBy="sign-out-title" showClose={false}>
      <div className="flex size-12 items-center justify-center rounded-xl border border-danger-line bg-danger-soft text-danger">
        <WarningIcon size={24} />
      </div>
      <h2 id="sign-out-title" className="mt-4 text-[22px] font-bold">
        Sign out without syncing?
      </h2>
      <p className="mt-2.5 text-[14.5px] leading-relaxed text-ink-2">
        {unsynced} {one ? "change hasn’t" : "changes haven’t"} reached your account yet. Signing out clears your plates and
        trips from this device, so {one ? "it" : "they"} would be lost for good. Stay signed in and{" "}
        {one ? "it" : "they"} will sync when you have signal.
      </p>
      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={onCancel}
          className="flex h-12 grow items-center justify-center rounded-lg border border-line-2 bg-surface px-4 text-[15px] font-semibold transition-colors hover:bg-surface-2"
        >
          Stay signed in
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="flex h-12 grow items-center justify-center rounded-lg border border-danger-line bg-danger-soft px-4 text-[15px] font-semibold text-danger transition-colors hover:border-danger hover:bg-danger hover:text-white"
        >
          Sign out anyway
        </button>
      </div>
    </Modal>
  );
}
