import { WarningIcon } from "./Icons";

interface SignInReminderProps {
  /** Why the last sign-in didn't work, if it didn't. */
  error: string | null;
  onSignIn: () => void;
  onDismiss: () => void;
}

/** Tells a signed-out player with plates to lose that this browser has the only copy. */
export function SignInReminder({ error, onSignIn, onDismiss }: SignInReminderProps) {
  return (
    <section
      aria-labelledby="sign-in-reminder"
      className="@container rounded-3xl border border-accent-line bg-accent-soft p-4 lg:max-w-[720px]"
    >
      {/* Sized by the card, not the window: beside the desktop panel it can be phone-narrow. */}
      <div className="flex flex-col gap-3 @xl:flex-row @xl:items-center @xl:gap-5">
        <div className="min-w-0 grow">
          <h2 id="sign-in-reminder" className="font-sans text-[14.5px] font-bold tracking-normal">
            Don’t lose your plates
          </h2>
          <p className="mt-0.5 text-[13px] leading-snug text-ink-2">
            They’re only saved in this browser. Sign in or create an account to keep them if its data is cleared or you
            switch devices. Not ready? You can do this later in Settings.
          </p>
          {error && (
            <p role="alert" className="mt-2 flex items-start gap-2 text-[13px] leading-snug text-ink-2">
              <WarningIcon size={15} className="mt-px shrink-0 text-trip" />
              {error}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={onSignIn}
            className="h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90"
          >
            Sign in or create account
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="h-11 rounded-xl px-3 text-sm font-semibold text-ink-2 transition-colors hover:text-ink"
          >
            Not now
          </button>
        </div>
      </div>
    </section>
  );
}
