"use client";

import { SaveButton, ToggleRow } from "./controls";

const CHOICES = [
  { title: "Email notifications", description: "Activity summaries and alerts by email.", on: true },
  { title: "System notifications", description: "In-app alerts for important platform events.", on: true },
  { title: "Login alerts", description: "A message when your account is opened on a new device.", on: false },
];

/** No API stores these choices yet, so they are shown but cannot be changed. */
export function NotificationPreferences() {
  return (
    <div className="grid gap-2">
      <p className="pb-1 pt-0.5 text-xs text-muted-foreground">These choices can&apos;t be changed yet.</p>
      {CHOICES.map((c) => (
        <ToggleRow key={c.title} title={c.title} description={c.description} checked={c.on} onChange={() => {}} disabled />
      ))}
      <SaveButton type="button" disabled className="mt-2" />
    </div>
  );
}
