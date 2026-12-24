"use client";

import Link from "next/link";
import { Ban, Check, Eye, Pencil, Power, Trash2, type LucideIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ── Icon actions in table rows ─────────────────────────────────────────── */
const KIND: Record<string, LucideIcon> = { view: Eye, edit: Pencil, disable: Power, enable: Power, delete: Trash2, approve: Check, reject: Ban };
const RED = new Set(["disable", "delete", "reject"]);

/** 33px bordered icon button. `label` is read out and shown as the tooltip. */
export function IconAction({
  kind,
  icon,
  label,
  href,
  onClick,
  disabled,
  danger,
}: {
  kind?: keyof typeof KIND | string;
  icon?: ReactNode;
  label: string;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const Icon = kind ? KIND[kind] : undefined;
  const cls = cn(
    "inline-flex h-[33px] w-[33px] shrink-0 items-center justify-center rounded-lg border border-border transition-colors hover:bg-tint disabled:opacity-45",
    danger ?? RED.has(kind ?? "") ? "text-danger-ink" : "text-[#1e3556] dark:text-[#84cfff]",
  );
  const content = icon ?? (Icon ? <Icon size={17} strokeWidth={1.8} /> : null);
  if (href) {
    return (
      <Link href={href} aria-label={label} title={label} className={cls}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={cls}>
      {content}
    </button>
  );
}

export function RowActions({ children }: { children: ReactNode }) {
  return <div className="inline-flex items-center gap-1 whitespace-nowrap">{children}</div>;
}

/* ── Badges ─────────────────────────────────────────────────────────────── */
export type Tone = "ok" | "wait" | "bad" | "info" | "off";
const FILLED: Record<Tone, string> = {
  ok: "bg-[#d9f7e8] text-[#00613e]",
  wait: "bg-[#ffedcc] text-[#854608]",
  bad: "bg-[#ffdfdf] text-[#9e283a]",
  info: "bg-[#deecff] text-[#1550a5]",
  off: "bg-muted text-muted-foreground",
};

/** Filled pill for outcomes: Successful, Pending, Failed. */
export function ToneBadge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={cn("inline-block whitespace-nowrap rounded-[20px] px-2.5 py-[5px] text-xs font-[550] leading-[18px]", FILLED[tone])}>{children}</span>;
}

/** Outlined label for record states: Active, Inactive, Expired, Completed. */
export function StateBadge({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap rounded-[7px] border px-[7px] py-[3px] text-[11px] font-semibold leading-[16.5px]",
        on ? "border-current text-[#357732] dark:text-[#81c46c]" : "border-current text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}

const AIR: Record<string, string> = {
  "On air": "bg-[#ef216014] text-[#cc2255] dark:bg-[#ef216033] dark:text-[#ff8fae]",
  "Up next": "bg-[#ffad161a] text-[#b86800] dark:bg-[#ffad1626] dark:text-[#ffc566]",
  Active: "bg-[#058a6615] text-[#07835f] dark:bg-[#058a6633] dark:text-[#6fdcb8]",
  Disabled: "bg-[#8881] text-muted-foreground",
};

export function AirBadge({ state }: { state: "On air" | "Up next" | "Active" | "Disabled" }) {
  return <span className={cn("inline-block whitespace-nowrap rounded-md px-[9px] py-[5px] text-xs font-semibold leading-[18px]", AIR[state])}>{state}</span>;
}

/* ── Day chips ──────────────────────────────────────────────────────────── */
export const WEEK = [
  { key: "monday", short: "Mo", name: "Monday", color: "#1c70d0" },
  { key: "tuesday", short: "Tu", name: "Tuesday", color: "#7753c1" },
  { key: "wednesday", short: "We", name: "Wednesday", color: "#d13970" },
  { key: "thursday", short: "Th", name: "Thursday", color: "#bd5512" },
  { key: "friday", short: "Fr", name: "Friday", color: "#047f68" },
  { key: "saturday", short: "Sa", name: "Saturday", color: "#1d829e" },
  { key: "sunday", short: "Su", name: "Sunday", color: "#a247ac" },
] as const;

/** `days` accepts full lowercase names ("monday") in any order. */
export function DayPills({ days }: { days: string[] }) {
  const on = new Set(days.map((d) => d.toLowerCase()));
  return (
    <span className="inline-flex gap-1 whitespace-nowrap">
      {WEEK.map((d) => (
        <span
          key={d.key}
          className="va-day"
          data-on={on.has(d.key)}
          style={{ "--day": d.color } as CSSProperties}
          title={`${d.name} · ${on.has(d.key) ? "Scheduled" : "Off"}`}
        >
          {d.short}
        </span>
      ))}
    </span>
  );
}

/** Day picker for show forms, with Weekdays, Weekend and Every day shortcuts. */
export function DayPicker({ value, onChange }: { value: string[]; onChange: (days: string[]) => void }) {
  const on = new Set(value.map((d) => d.toLowerCase()));
  const preset = (from: number, to: number) => onChange(WEEK.slice(from, to).map((d) => d.key));
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {WEEK.map((d) => {
          const active = on.has(d.key);
          return (
            <button
              key={d.key}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(active ? value.filter((v) => v.toLowerCase() !== d.key) : [...value, d.key])}
              className="min-w-[44px] flex-1 rounded-lg border p-2 text-center text-[13px] font-medium"
              style={active ? { background: d.color, borderColor: d.color, color: "#fff" } : { borderColor: d.color, background: `color-mix(in srgb, ${d.color} 8%, transparent)` }}
            >
              {d.name.slice(0, 3)}
            </button>
          );
        })}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-[7px]">
        {([["Weekdays", 0, 5], ["Weekend", 5, 7], ["Every day", 0, 7]] as const).map(([label, a, b]) => (
          <button key={label} type="button" onClick={() => preset(a, b)} className="min-h-[30px] rounded-[7px] border border-border bg-background px-[9px] text-xs font-normal hover:bg-tint">
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── Tabs ───────────────────────────────────────────────────────────────── */
export interface TabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
  tone?: "ok" | "info" | "bad";
}
const TAB_TONE = { ok: "border-[#199967] text-[#199967]", info: "border-[#2780ed] text-[#2683ec]", bad: "border-[#eb4c63] text-[#eb4c63]" };

/** Underlined tabs with counts, for example Successful · 12. */
export function CountTabs<T extends string>({ items, value, onChange, label = "Status" }: { items: TabItem<T>[]; value: T; onChange: (id: T) => void; label?: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-1.5 pb-[18px]">
      {items.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={cn("h-10 border-b-2 px-3.5 text-sm", value === t.id ? TAB_TONE[t.tone ?? "info"] : "border-transparent text-muted-foreground hover:text-foreground")}
        >
          {t.label}
          {t.count !== undefined && ` · ${t.count.toLocaleString("en-US")}`}
        </button>
      ))}
    </div>
  );
}

/** Button-style tabs: the chosen one is solid navy. */
export function ButtonTabs<T extends string>({ items, value, onChange, label = "Section" }: { items: TabItem<T>[]; value: T; onChange: (id: T) => void; label?: string }) {
  return (
    <div role="tablist" aria-label={label} className="mb-4 flex flex-wrap gap-2.5">
      {items.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={cn(
            "h-[39px] rounded-lg border px-3.5 text-sm",
            value === t.id ? "border-transparent bg-[var(--tab-active)] font-semibold text-white" : "border-border bg-card text-foreground hover:bg-tint",
          )}
        >
          {t.label}
          {t.count !== undefined && ` · ${t.count.toLocaleString("en-US")}`}
        </button>
      ))}
    </div>
  );
}

/* ── Tables and panels ──────────────────────────────────────────────────── */
/** Scroll container for a table. `boxed` draws the border used on dashboards and in dialogs. */
export function TableWrap({ children, boxed, stickyActions, className }: { children: ReactNode; boxed?: boolean; stickyActions?: boolean; className?: string }) {
  return <div className={cn("va-table-wrap", boxed && "va-boxed", stickyActions && "va-sticky-actions", className)}>{children}</div>;
}

/** A full-width "nothing here" row. */
export function EmptyRow({ colSpan, children = "No records found." }: { colSpan: number; children?: ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="!py-11 text-center text-muted-foreground">
        {/* Stays in the middle of the visible part when the table is wider than the screen */}
        <div className="sticky left-3 mx-auto w-fit max-w-[calc(100vw-72px)] whitespace-normal">{children}</div>
      </td>
    </tr>
  );
}

/** White card used on dashboards and detail pages. */
export function Panel({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-[15px] border border-border bg-card p-4 sm:p-[22px]", className)}>
      {(title || action) && (
        <div className="mb-[18px] flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="text-[17px] font-semibold leading-[25.5px] tracking-[-0.25px]">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
