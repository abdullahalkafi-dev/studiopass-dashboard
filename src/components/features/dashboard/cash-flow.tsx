"use client";

import type { CSSProperties } from "react";
import type { CashFlowKey, DashboardActivity, DashboardStatsResponse } from "@/features/dashboard/dashboardApi";
import { money } from "@/utils/table-format";
import { figure, SmallPanel } from "./parts";

const CARDS: { key: CashFlowKey; label: string; tone: string }[] = [
  { key: "today", label: "Today", tone: "#1682f8" },
  { key: "yesterday", label: "Yesterday", tone: "#f97836" },
  { key: "thisWeek", label: "This week", tone: "#0abb90" },
  { key: "lastWeek", label: "Last week", tone: "#9649ff" },
  { key: "thisMonth", label: "This month", tone: "#fe4184" },
  { key: "lastMonth", label: "Last month", tone: "#1682f8" },
];

const change = (pct: number) => (pct === 0 ? "No change" : `${pct > 0 ? "Up" : "Down"} ${Math.abs(pct).toLocaleString("en-US")}%`);

export function CashFlow({ cashFlow, refunds, oneStation }: { cashFlow: DashboardStatsResponse["cashFlow"]; refunds?: DashboardActivity["refunds"]; oneStation: boolean }) {
  return (
    <SmallPanel title="Cash flow summary · UGX" className="mb-6">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 min-[871px]:grid-cols-3">
        {CARDS.map(({ key, label, tone }) => {
          // Top-ups are not tied to a station, so for one station there is no figure, not a zero
          const period = oneStation ? undefined : cashFlow[key];
          return (
            <div key={key} className="va-cash min-w-0" style={{ "--tone": tone } as CSSProperties}>
              <span className="block text-sm">{label}</span>
              <strong className="mt-2 block text-lg font-semibold leading-7 tracking-[-0.3px] tabular-nums [overflow-wrap:anywhere] sm:text-xl">{figure(period?.amount)}</strong>
              {period?.percentChange != null && <span className="block text-xs text-muted-foreground">{change(period.percentChange)} on the period before</span>}
            </div>
          );
        })}
      </div>
      <p className="mt-3.5 text-[13px] text-muted-foreground">
        {oneStation
          ? "A top-up belongs to the listener, not to a station, so cash flow can't be shown for one station."
          : refunds?.recorded
            ? `Refunds paid back in these days: ${money(refunds.amount)}.`
            : "No money refunds are recorded, so nothing is taken off these amounts."}
      </p>
    </SmallPanel>
  );
}
