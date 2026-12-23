"use client";

import { useState } from "react";
import { StateBadge, ToneBadge, type Tone } from "@/components/va/pieces";
import { resolveUrl } from "@/lib/utils";

interface SectionHeaderProps {
  title: string;
  sub?: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}

export function SectionHeader({ title, sub, action, children }: SectionHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
      <div>
        <h2 className="text-[17px] font-semibold leading-[25.5px] tracking-[-0.25px] text-foreground">{title}</h2>
        {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
      </div>
      {(action || children) && (
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
          {action || children}
        </div>
      )}
    </div>
  );
}

const BADGE_TONE: Record<"success" | "danger" | "neutral" | "warn" | "pending", Tone> = {
  success: "ok",
  danger: "bad",
  neutral: "off",
  warn: "wait",
  pending: "wait",
};

/** Active and Inactive are record states (outlined); everything else is an outcome (filled pill). */
export function StatusBadge({ label, variant }: { label: string; variant: "success" | "danger" | "neutral" | "warn" | "pending" }) {
  if (/^(active|inactive|disabled|expired|completed|ended|closed)$/i.test(label)) {
    return <StateBadge on={/^active$/i.test(label)}>{label}</StateBadge>;
  }
  return <ToneBadge tone={BADGE_TONE[variant]}>{label}</ToneBadge>;
}

export function sv(s: string): "success" | "danger" | "neutral" | "pending" {
  if (["Active", "Successful", "Delivered", "Completed", "completed"].includes(s)) return "success";
  if (["Inactive", "Failed", "failed"].includes(s)) return "danger";
  if (["Pending", "pending"].includes(s)) return "pending";
  return "neutral";
}

export function Avatar({
  src,
  initials,
  size = "md",
  className,
  onClick,
}: {
  src?: string | null;
  initials: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  onClick?: () => void;
}) {
  const [imgError, setImgError] = useState(false);
  const pal = [
    "bg-tint text-link dark:bg-tint dark:text-link",
    "bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-400",
    "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400",
    "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400",
    "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400",
  ];
  const charCode = (initials || "L").charCodeAt(0) || 0;
  const c = className || pal[charCode % pal.length];
  const sizeMap: Record<string, string> = {
    sm: "w-7 h-7 text-[10px]",
    md: "w-[35px] h-[35px] text-xs",
    lg: "w-12 h-12 text-sm",
    xl: "w-14 h-14 text-base",
  };
  const s = sizeMap[size] || sizeMap.md;
  const resolved = resolveUrl(src);

  if (resolved && !imgError) {
    return (
      <img
        src={resolved}
        alt={initials || "Avatar"}
        onError={() => setImgError(true)}
        onClick={onClick}
        className={`${s} rounded-full object-cover shrink-0 ${
          onClick ? "cursor-pointer hover:opacity-85 hover:scale-105 transition-all" : ""
        } ${className || ""}`}
      />
    );
  }

  return (
    <div
      onClick={onClick}
      className={`${s} rounded-full ${c} flex items-center justify-center font-bold shrink-0 ${
        onClick ? "cursor-pointer hover:opacity-85 transition-opacity" : ""
      }`}
    >
      {initials}
    </div>
  );
}

export function ChartFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const periods = ["daily", "weekly", "monthly", "yearly"];
  return (
    <select
      aria-label="Period"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-[39px] rounded-lg border border-border bg-card px-3 text-sm capitalize text-foreground outline-none focus:border-ring"
    >
      {periods.map((o) => (
        <option key={o} value={o} className="capitalize">{o[0].toUpperCase() + o.slice(1)}</option>
      ))}
    </select>
  );
}
