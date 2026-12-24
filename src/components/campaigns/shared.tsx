"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { DialogCancel, DialogConfirm, Field, SelectInput, VaDialog } from "@/components/va/dialog";
import { StateBadge } from "@/components/va/pieces";
import { StationPicker } from "@/components/va/pickers";
import { useRole } from "@/contexts/role-context";
import { useGetStationsQuery } from "@/features/station/stationApi";
import { useTimezone } from "@/hooks/use-timezone";
import { cn } from "@/lib/utils";

/* ── Small helpers ──────────────────────────────────────────────────────── */
export interface StationRef {
  _id?: string;
  id?: string;
  name?: string;
  stationCode?: string | null;
  category?: string;
  channelType?: string | null;
  partner?: string | { _id?: string; id?: string };
  country?: string | { _id?: string; id?: string; name?: string; timezone?: string; currency?: string };
}

/** Id of a record that the API sends either as an id or as an object */
export const idOf = (v?: string | { _id?: string; id?: string } | null): string => (typeof v === "object" ? (v?._id ?? v?.id ?? "") : (v ?? ""));

export const countryOf = (s?: StationRef | null) => (typeof s?.country === "object" ? s.country : undefined);

export const apiMessage = (err: unknown, fallback: string): string => (err as { data?: { message?: string } })?.data?.message || fallback;

export const sentence = (s?: string | null): string => (s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ") : "—");

export function StatusCell({ status }: { status?: string }) {
  return <StateBadge on={status === "active"}>{sentence(status)}</StateBadge>;
}

/** Time zone of a station's country. Falls back to the signed-in person's zone. */
export function useStationZone(): (station?: string | StationRef | null) => string {
  const own = useTimezone();
  const role = useRole();
  const { data } = useGetStationsQuery({ limit: 100 }, { skip: role !== "super_admin" && role !== "partner_admin" });
  return useMemo(() => {
    const rows: StationRef[] = Array.isArray(data?.data) ? data.data : [];
    const zones = new Map(rows.map((s) => [idOf(s), countryOf(s)?.timezone]));
    return (station) => zones.get(idOf(station)) || (typeof station === "object" ? countryOf(station)?.timezone : undefined) || own;
  }, [data, own]);
}

/** A table date that puts the time on a second line only when the column is narrow. */
export function DateText({ children }: { children: string }) {
  const [day, ...time] = children.split(" ");
  return <><span className="whitespace-nowrap">{day}</span> {time.length > 0 && <span className="whitespace-nowrap">{time.join(" ")}</span>}</>;
}

/* ── Lists ──────────────────────────────────────────────────────────────── */
/** Totals under a table, for example "3 active · 9 expired". */
export function ListSummary({ items }: { items: (string | false | undefined)[] }) {
  const shown = items.filter(Boolean);
  if (!shown.length) return null;
  return <p className="px-4 pb-2 text-[13px] text-muted-foreground max-sm:px-1">{shown.join(" · ")}</p>;
}

export interface ListFilters {
  station: string;
  status: string;
  type: string;
}
export const NO_LIST_FILTERS: ListFilters = { station: "", status: "", type: "" };
export const activeFilters = (f: ListFilters) => Object.values(f).filter(Boolean).length;

type Choice = readonly [value: string, label: string];

export function ListFilterDialog({
  value,
  stationLabel,
  category,
  statuses,
  types,
  onApply,
  onClose,
}: {
  value: ListFilters;
  /** Leave out when the person only has one station */
  stationLabel?: string;
  category?: string;
  statuses: readonly Choice[];
  types?: readonly Choice[];
  onApply: (f: ListFilters) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const active = activeFilters(value) > 0;
  const select = (label: string, key: "status" | "type", choices: readonly Choice[]) => (
    <Field label={label}>
      <SelectInput value={draft[key]} onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}>
        <option value="">All</option>
        {choices.map(([v, text]) => (
          <option key={v} value={v}>{text}</option>
        ))}
      </SelectInput>
    </Field>
  );
  return (
    <VaDialog
      title="Filter"
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault();
        onApply(draft);
      }}
      footer={
        <>
          <DialogCancel onClick={active ? () => onApply(NO_LIST_FILTERS) : onClose}>{active ? "Clear filters" : "Cancel"}</DialogCancel>
          <DialogConfirm type="submit">Filter</DialogConfirm>
        </>
      }
    >
      {stationLabel && (
        <Field label={stationLabel} htmlFor="campaign-filter-station">
          <StationPicker id="campaign-filter-station" category={category} value={draft.station} onChange={(station) => setDraft((d) => ({ ...d, station }))} />
        </Field>
      )}
      {select("Status", "status", statuses)}
      {types && select("Type", "type", types)}
    </VaDialog>
  );
}

/** Asks before something that can't be undone. */
export function ConfirmDialog({ title, children, confirm, loading, onConfirm, onClose }: { title: string; children: ReactNode; confirm: string; loading?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <VaDialog
      title={title}
      size="sm"
      onClose={onClose}
      footer={
        <>
          <DialogCancel onClick={onClose} disabled={loading}>Keep it</DialogCancel>
          <DialogConfirm tone="danger" loading={loading} onClick={onConfirm}>{confirm}</DialogConfirm>
        </>
      }
    >
      <div className="text-sm leading-relaxed">{children}</div>
    </VaDialog>
  );
}

/* ── Detail pages and forms ─────────────────────────────────────────────── */
export function PageMessage({ children, href, link }: { children: ReactNode; href?: string; link?: string }) {
  return (
    <div className="py-16 text-center text-sm text-muted-foreground">
      <p>{children}</p>
      {href && <Link href={href} className="mt-2 inline-block text-link hover:underline">{link}</Link>}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return <p role="note" className="mb-4 rounded-lg border border-border bg-tint px-4 py-3 text-[13px] leading-relaxed">{children}</p>;
}

/** Share of the votes as a thin bar with the number next to it. */
export function ShareBar({ percent }: { percent: number }) {
  return (
    <span className="flex items-center gap-3">
      <span className="h-2 min-w-[90px] flex-1 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-link" style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
      </span>
      <span className="w-11 text-right font-semibold tabular-nums">{percent}%</span>
    </span>
  );
}

/** Cancel on the left, main button on the right, server error above them. */
export function FormFooter({ cancelHref, error, children }: { cancelHref: string; error?: string | null; children: ReactNode }) {
  return (
    <div>
      {error && <p role="alert" className="mb-3 text-[13px] text-danger-ink">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Link href={cancelHref} className="inline-flex h-[37px] items-center rounded-lg border border-border px-3.5 text-sm hover:bg-tint">Cancel</Link>
        {children}
      </div>
    </div>
  );
}

/** Row of equal buttons where one is chosen. */
export function ChoiceButtons<T extends string | number>({ options, value, onChange, label }: { options: { value: T; label: string; icon?: ReactNode }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "inline-flex h-[45px] items-center justify-center gap-2 rounded-lg border text-[13px]",
            o.value === value ? "border-transparent bg-[var(--tab-active)] font-semibold text-white" : "border-border bg-card font-medium hover:bg-tint",
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}
