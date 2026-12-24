"use client";

import { ConfirmDialog } from "@/components/users/confirm-dialog";
import { idOf } from "@/components/users/staff";
import { WEEK } from "@/components/va/pieces";
import { useUpdateShowMutation, type ShowResponse } from "@/features/show/showApi";

export type AirState = "On air" | "Up next" | "Active" | "Disabled";

/** Minutes from now to the show's next start, in the given time zone. */
function minutesToStart(show: ShowResponse, timezone: string): number {
  const p: Record<string, string> = {};
  for (const x of new Intl.DateTimeFormat("en-GB", { timeZone: timezone || undefined, weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date())) p[x.type] = x.value;
  const today = WEEK.findIndex((d) => d.name === p.weekday);
  const now = Number(p.hour) * 60 + Number(p.minute);
  const start = Number(show.startTime.slice(0, 2)) * 60 + Number(show.startTime.slice(3, 5));
  let best = Infinity;
  for (const day of show.days) {
    const index = WEEK.findIndex((d) => d.key === day.toLowerCase());
    if (index < 0) continue;
    let wait = ((index - today + 7) % 7) * 1440 + start - now;
    if (wait <= 0) wait += 7 * 1440;
    best = Math.min(best, wait);
  }
  return best;
}

/** On air comes from the server. "Up next" is the station's nearest coming show. */
export function airStates(shows: ShowResponse[], timezone: string): Map<string, AirState> {
  const next = new Map<string, { id: string; wait: number }>();
  for (const s of shows) {
    if (s.status !== "Scheduled") continue;
    const station = idOf(s.station);
    const wait = minutesToStart(s, timezone);
    if (wait < (next.get(station)?.wait ?? Infinity)) next.set(station, { id: idOf(s), wait });
  }
  return new Map(
    shows.map((s) => {
      const id = idOf(s);
      const state: AirState = s.status === "Inactive" ? "Disabled" : s.status === "Active" ? "On air" : next.get(idOf(s.station))?.id === id ? "Up next" : "Active";
      return [id, state];
    }),
  );
}

export function ToggleShowDialog({ show, onClose }: { show: ShowResponse; onClose: () => void }) {
  const [updateShow] = useUpdateShowMutation();
  const on = show.status !== "Inactive";
  return (
    <ConfirmDialog
      title={on ? "Disable show" : "Enable show"}
      action={on ? "Disable" : "Enable"}
      danger={on}
      done={`${show.name} is now ${on ? "disabled" : "active"}.`}
      run={() => updateShow({ id: idOf(show), status: on ? "Inactive" : "Active" }).unwrap()}
      onClose={onClose}
    >
      <p>{on ? "Disable" : "Enable"} <b className="font-semibold">{show.name}</b>?</p>
      <p className="text-muted-foreground">{on ? "It leaves the station's schedule until you enable it again. Nothing is deleted." : "It goes back into the station's schedule at its days and times."}</p>
    </ConfirmDialog>
  );
}
