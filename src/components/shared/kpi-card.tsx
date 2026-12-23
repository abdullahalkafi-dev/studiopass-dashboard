"use client";

import { TrendingUp, TrendingDown } from "lucide-react";
import type { ReactNode } from "react";

interface KpiCardProps {
  label: string;
  value: string;
  sub?: string;
  trend?: { val: string; up: boolean } | string;
  trendUp?: boolean;
  /** Optional 24-point (or any length) series drawn as a small line */
  spark?: number[];
  selected?: boolean;
  onClick?: () => void;
  // Kept so older callers compile; the VA4 cards show no icon tile
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon?: any;
  iconBg?: string;
}

function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const points = values.map((v, i) => `${(i * 100) / Math.max(1, values.length - 1)},${30 - (v / max) * 28}`).join(" ");
  return (
    <svg aria-hidden="true" viewBox="0 0 100 32" className="absolute bottom-3 right-2.5 -z-10 hidden h-[30px] w-[30%] max-w-[67px] opacity-80 min-[1101px]:block">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

/** Overview card. Colours come from its position inside <KpiRow>; the first card is the solid blue one. */
export function KpiCard({ label, value, sub, trend, trendUp, spark, selected, onClick }: KpiCardProps) {
  const trendObj = typeof trend === "string" ? { val: trend, up: trendUp ?? !trend.startsWith("-") } : trend;
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} {...(onClick ? { type: "button" as const, "aria-pressed": !!selected } : {})} className={`va-kpi block w-full text-left ${selected ? "ring-2 ring-ring" : ""}`}>
      <span className="block text-sm font-medium leading-[21px]">{label}</span>
      <strong className="mt-3 block text-[22px] font-[650] leading-[33px] tracking-[-0.8px] [overflow-wrap:anywhere] sm:text-[26px] sm:leading-[39px]">{value}</strong>
      {sub && <span className="block text-xs opacity-90">{sub}</span>}
      {trendObj && (
        <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold">
          {trendObj.up ? <TrendingUp size={12} /> : <TrendingDown size={12} />} {trendObj.val}
        </span>
      )}
      {spark && spark.length > 1 && <Sparkline values={spark} />}
    </Tag>
  );
}

/** Row of overview cards. `plain` leaves out the solid first card (used for small counters). */
export function KpiRow({ children, plain }: { children: ReactNode; plain?: boolean }) {
  return <div className={`va-kpi-row mb-5 ${plain ? "va-kpi-plain" : ""}`}>{children}</div>;
}
