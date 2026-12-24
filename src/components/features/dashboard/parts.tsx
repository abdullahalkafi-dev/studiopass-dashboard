"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { count } from "@/utils/table-format";

export const NOT_AVAILABLE = "Unavailable";

/** The figure, or "Unavailable" when it could not be worked out. 0 stays 0. */
export const figure = (n?: number | null) => (n === null || n === undefined ? NOT_AVAILABLE : count(n));

/** Smaller card for summaries and shortcuts. */
export function SmallPanel({ title, action, children, className }: { title: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-lg border border-border bg-card p-4", className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold leading-[25.5px] tracking-[-0.25px]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Bordered shortcut with an icon. */
export function ShortcutLink({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex h-[37px] items-center gap-3 whitespace-nowrap rounded-lg border border-border px-3.5 text-sm hover:bg-tint">
      {icon}
      {children}
    </Link>
  );
}

/** "Open the full page" link in the corner of a panel. */
export function PanelLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-[33px] items-center text-sm font-medium text-link hover:underline">
      {children}
    </Link>
  );
}

export function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const width = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <span className="block h-2.5 overflow-hidden rounded-[10px] bg-border" aria-hidden="true">
      <span className="block h-full rounded-[10px]" style={{ width: `${width}%`, minWidth: value > 0 ? 6 : 0, background: color }} />
    </span>
  );
}

/** Message inside a panel that has nothing to show. */
export function PanelNote({ title, children, action }: { title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center">
      <p className="text-sm font-medium">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-[13px] text-muted-foreground">{children}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

/** Grey blocks shown while the page's figures load. */
export function OverviewLoading({ cards = 5 }: { cards?: number }) {
  return (
    <div role="status" aria-label="Loading dashboard" className="animate-pulse">
      <div className="va-kpi-row mb-5">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="h-[112px] rounded-[14px] border border-border bg-card" />
        ))}
      </div>
      <div className="h-[420px] rounded-[15px] border border-border bg-card" />
    </div>
  );
}

/** The page's figures could not be loaded at all. */
export function OverviewError({ onRetry, busy, message }: { onRetry: () => void; busy?: boolean; message?: string }) {
  return (
    <section role="alert" className="rounded-[15px] border border-border bg-card px-5 py-14 text-center">
      <h2 className="text-[17px] font-semibold">The dashboard could not be loaded</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">{message || "The server did not answer. Your data is safe. Please try again."}</p>
      <button type="button" onClick={onRetry} disabled={busy} className="mt-5 inline-flex h-[39px] items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-45">
        {busy ? "Loading…" : "Try again"}
      </button>
    </section>
  );
}
