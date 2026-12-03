import { useState } from "react";
import { ChevronRightIcon, PlusIcon, StarIcon } from "./Icons";
import { Modal } from "./Modal";
import { defaultTripName, type Trip } from "../hooks/useTrips";
import { shortDate, tripDates, tripDay, type TripSummary } from "../lib/trips";

interface TripsViewProps {
  trips: Trip[];
  activeTrip: Trip | null;
  summaryFor: (tripId: string | null) => TripSummary;
  onStart: (name: string) => void;
  onEnd: () => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onPlay: () => void;
}

const BUTTON = "flex h-11 items-center justify-center gap-2 rounded-2xl px-4 text-[14px] font-semibold transition-colors";

export function TripsView({ trips, activeTrip, summaryFor, onStart, onEnd, onRename, onDelete, onPlay }: TripsViewProps) {
  const [starting, setStarting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const past = trips.filter((trip) => trip.endedAt !== null).sort((a, b) => b.startedAt - a.startedAt);
  const loose = summaryFor(null);
  const active = activeTrip ? summaryFor(activeTrip.id) : null;
  const open = trips.find((trip) => trip.id === openId) ?? null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold">Trips</h1>
        <button type="button" onClick={() => setStarting(true)} className={`${BUTTON} rounded-full bg-ink text-bg hover:opacity-90`}>
          <PlusIcon size={15} />
          New trip
        </button>
      </div>

      {activeTrip && active ? (
        <section
          aria-label="Active trip"
          className="rounded-3xl border border-trip-line bg-gradient-to-br from-trip-soft to-transparent p-5"
        >
          <p className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.06em] text-trip">
            <span className="size-2 rounded-full bg-trip" />
            Active · Day {tripDay(activeTrip)}
          </p>
          <h2 className="mt-1.5 text-2xl font-bold">{activeTrip.name}</h2>
          <p className="mt-0.5 text-[13px] text-ink-2">Started {shortDate(activeTrip.startedAt)}</p>
          <Stats summary={active} />
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={onPlay} className={`${BUTTON} grow bg-trip text-trip-ink hover:opacity-90`}>
              Keep playing
            </button>
            <button type="button" onClick={() => setEnding(true)} className={`${BUTTON} grow border border-line-2 hover:bg-surface-2`}>
              End trip
            </button>
          </div>
        </section>
      ) : (
        <section className="rounded-3xl border border-line bg-surface p-5">
          <h2 className="text-xl font-bold">No trip running</h2>
          <p className="mt-1 text-[14px] leading-relaxed text-ink-2">
            Plates you log go straight into your passport. Start a trip to get a fresh board for the drive, while your
            passport keeps every plate you have ever found.
          </p>
          <button type="button" onClick={() => setStarting(true)} className={`${BUTTON} mt-4 w-full bg-trip text-trip-ink hover:opacity-90`}>
            Start a trip
          </button>
        </section>
      )}

      {(past.length > 0 || loose.plates > 0) && (
        <section>
          <h2 className="mb-2 text-[13px] font-semibold text-ink-2">Past trips</h2>
          <ul className="overflow-hidden rounded-3xl border border-line bg-surface">
            {past.map((trip) => {
              const summary = summaryFor(trip.id);
              const start = new Date(trip.startedAt);
              return (
                <li key={trip.id} className="-mb-px border-b border-line">
                  <button
                    type="button"
                    onClick={() => setOpenId(trip.id)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2"
                  >
                    <span className="flex size-11 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-surface-2 leading-none">
                      <span className="text-[9.5px] font-bold uppercase text-ink-2">
                        {start.toLocaleDateString(undefined, { month: "short" })}
                      </span>
                      <span className="mt-0.5 font-display text-[15px] font-bold">
                        {String(start.getFullYear()).slice(2)}
                      </span>
                    </span>
                    <span className="min-w-0 grow">
                      <span className="block truncate text-[15px] font-semibold">{trip.name}</span>
                      <span className="block truncate text-[12.5px] text-ink-2">
                        {summary.places} {summary.places === 1 ? "state" : "states"} · {summary.plates}{" "}
                        {summary.plates === 1 ? "plate" : "plates"}
                        {summary.firsts > 0 && ` · ${summary.firsts} new`}
                      </span>
                    </span>
                    <ChevronRightIcon size={15} className="shrink-0 text-ink-3" />
                  </button>
                </li>
              );
            })}
            {loose.plates > 0 && (
              <li className="-mb-px border-b border-line px-4 py-3">
                <span className="block text-[15px] font-semibold">Logged without a trip</span>
                <span className="block text-[12.5px] text-ink-2">
                  {loose.plates} {loose.plates === 1 ? "plate" : "plates"}, including everything found before trips
                  existed
                </span>
              </li>
            )}
          </ul>
        </section>
      )}

      {starting && (
        <StartTrip
          replacing={activeTrip}
          onCancel={() => setStarting(false)}
          onStart={(name) => {
            onStart(name);
            setStarting(false);
            onPlay();
          }}
        />
      )}

      {ending && activeTrip && active && (
        <Modal open onClose={() => setEnding(false)} labelledBy="end-trip-title">
          <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-trip">Trip recap</p>
          <h2 id="end-trip-title" className="mt-1 pr-12 text-2xl font-bold">
            End {activeTrip.name}?
          </h2>
          <p className="mt-1 text-[14px] text-ink-2">{tripDates(activeTrip)}</p>
          <Stats summary={active} />
          <p className="mt-4 text-[14px] leading-relaxed text-ink-2">
            Every plate stays in your passport, and the trip moves to Past trips. Until you start another, plates you
            log go straight into your passport.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button type="button" onClick={() => setEnding(false)} className={`${BUTTON} h-12 grow border border-line-2 hover:bg-surface-2`}>
              Keep going
            </button>
            <button
              type="button"
              onClick={() => {
                onEnd();
                setEnding(false);
              }}
              className={`${BUTTON} h-12 grow bg-trip text-trip-ink hover:opacity-90`}
            >
              End trip
            </button>
          </div>
        </Modal>
      )}

      {open && (
        <TripDetail
          trip={open}
          summary={summaryFor(open.id)}
          onClose={() => setOpenId(null)}
          onRename={(name) => onRename(open.id, name)}
          onDelete={() => {
            onDelete(open.id);
            setOpenId(null);
          }}
        />
      )}
    </div>
  );
}

function Stats({ summary }: { summary: TripSummary }) {
  return (
    <dl className="mt-4 grid grid-cols-3 gap-2">
      {[
        { label: summary.places === 1 ? "state" : "states", value: summary.places, tone: "" },
        { label: summary.plates === 1 ? "plate" : "plates", value: summary.plates, tone: "" },
        { label: "new to passport", value: summary.firsts, tone: "text-trip" },
      ].map(({ label, value, tone }) => (
        <div key={label}>
          <dd className={`font-display text-[24px] font-bold leading-none tabular-nums ${tone}`}>{value}</dd>
          <dt className="mt-1 text-[12px] text-ink-2">{label}</dt>
        </div>
      ))}
    </dl>
  );
}

function StartTrip({
  replacing,
  onCancel,
  onStart,
}: {
  replacing: Trip | null;
  onCancel: () => void;
  onStart: (name: string) => void;
}) {
  const [name, setName] = useState("");
  return (
    <Modal open onClose={onCancel} labelledBy="start-trip-title">
      <h2 id="start-trip-title" className="pr-12 text-2xl font-bold">
        Start a trip
      </h2>
      <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">
        You get a fresh board for this drive. Every plate you log also goes into your passport.
      </p>
      <form
        className="mt-5"
        onSubmit={(event) => {
          event.preventDefault();
          onStart(name);
        }}
      >
        <label htmlFor="trip-name" className="text-[13px] font-semibold text-ink-2">
          Trip name
        </label>
        <input
          id="trip-name"
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={defaultTripName(Date.now())}
          maxLength={60}
          className="mt-1.5 h-12 w-full rounded-2xl border border-line-2 bg-surface-2 px-4 text-base outline-none placeholder:text-ink-3 focus:border-trip"
        />
        {replacing && (
          <p className="mt-3 text-[13px] text-ink-2">
            This ends <span className="font-semibold text-ink">{replacing.name}</span>. Its plates stay in your passport.
          </p>
        )}
        <button type="submit" className={`${BUTTON} mt-5 h-12 w-full bg-trip text-trip-ink hover:opacity-90`}>
          Start trip
        </button>
      </form>
    </Modal>
  );
}

function TripDetail({
  trip,
  summary,
  onClose,
  onRename,
  onDelete,
}: {
  trip: Trip;
  summary: TripSummary;
  onClose: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(trip.name);
  const [confirming, setConfirming] = useState(false);
  return (
    <Modal open onClose={onClose} labelledBy="trip-detail-title">
      <label htmlFor="trip-detail-title" className="sr-only">
        Trip name
      </label>
      <input
        id="trip-detail-title"
        value={name}
        onChange={(event) => setName(event.target.value)}
        onBlur={() => (name.trim() ? onRename(name) : setName(trip.name))}
        maxLength={60}
        className="w-[calc(100%-56px)] rounded-lg bg-transparent font-display text-2xl font-bold outline-none focus:bg-surface-2"
      />
      <p className="mt-1 text-[14px] text-ink-2">{tripDates(trip)}</p>
      <Stats summary={summary} />

      {summary.finds.length > 0 && (
        <ul className="mt-5 flex flex-col divide-y divide-line rounded-2xl border border-line">
          {summary.finds.map(({ plate, at, first }) => (
            <li key={plate.id} className="flex items-center gap-3 px-3.5 py-2.5">
              <span className="min-w-0 grow">
                <span className="block truncate text-[14px] font-semibold">{plate.state}</span>
                <span className="block truncate text-[12px] text-ink-2">{plate.design_name}</span>
              </span>
              {first && <StarIcon size={14} className="shrink-0 text-trip" />}
              <span className="shrink-0 text-[12px] text-ink-3">{at ? shortDate(at) : ""}</span>
            </li>
          ))}
        </ul>
      )}

      {confirming ? (
        <div className="mt-6 rounded-2xl border border-danger-line bg-danger-soft p-4">
          <p className="text-[14px] font-semibold text-danger">Delete {trip.name}?</p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-2">
            Its plates come out of your passport too, unless you also logged them somewhere else. There is no undo.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setConfirming(false)} className={`${BUTTON} grow border border-line-2 bg-surface`}>
              Keep it
            </button>
            <button type="button" onClick={onDelete} className={`${BUTTON} grow bg-danger text-white`}>
              Delete trip
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="mt-6 text-[13.5px] font-semibold text-danger underline-offset-2 hover:underline"
        >
          Delete this trip
        </button>
      )}
    </Modal>
  );
}
