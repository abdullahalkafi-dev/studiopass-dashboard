"use client";

import type { ReactNode } from "react";
import { Panel } from "@/components/va/pieces";
import { cn } from "@/lib/utils";
import { count } from "@/utils/table-format";
import { Bar, NOT_AVAILABLE, PanelNote } from "./parts";

const DAY_COLORS = ["#f64967", "#ff972b", "#efbc24", "#37ae75", "#10bacc", "#2488ed", "#a459db"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-23" to "23 Dec 2026". The server already worked out the day in East Africa Time. */
const dayLabel = (date: string) => {
  const [y, m, d] = date.split("-");
  return `${d} ${MONTHS[Number(m) - 1]} ${y}`;
};

/** One row per calendar day, newest first, and the total of the period. */
export function DailyList({
  title,
  days,
  rows,
  total,
  unit,
  missing,
  action,
}: {
  title: string;
  days: number;
  rows: { date: string; value: number | null }[];
  total: number | null;
  unit?: string;
  missing?: ReactNode;
  action?: ReactNode;
}) {
  const max = Math.max(0, ...rows.map((r) => r.value ?? 0));
  return (
    <Panel title={title} action={action}>
      {total === null ? (
        <PanelNote title={NOT_AVAILABLE}>{missing ?? "This figure could not be worked out right now. Reload the page to try again."}</PanelNote>
      ) : (
        <>
          <ul className={cn(rows.length > 7 && "max-h-[245px] overflow-y-auto pr-2")} tabIndex={rows.length > 7 ? 0 : undefined} aria-label={title}>
            {rows.map((r, i) => (
              <li key={r.date} className="grid h-[35px] grid-cols-[88px_1fr_74px] items-center gap-3 text-[13px] sm:grid-cols-[100px_1fr_84px]">
                <span>{dayLabel(r.date)}</span>
                <Bar value={r.value ?? 0} max={max} color={DAY_COLORS[i % DAY_COLORS.length]} />
                <span className="text-right tabular-nums">{count(r.value)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-[15px] text-sm">
            <span>{days}-day total</span>
            <strong className="font-semibold tabular-nums">{unit ? `${unit} ` : ""}{count(total)}</strong>
          </p>
        </>
      )}
    </Panel>
  );
}
