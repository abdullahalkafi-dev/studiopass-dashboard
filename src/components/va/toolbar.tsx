"use client";

import Link from "next/link";
import { Download, ListFilter, Loader2, Plus, Search } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

const TOOL = "inline-flex h-[39px] items-center justify-center whitespace-nowrap rounded-lg text-sm transition-[filter,transform,background-color] disabled:cursor-default disabled:opacity-45";

export function SearchBox({
  value,
  onChange,
  placeholder = "Search",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <label className={cn("relative flex h-[39px] items-center max-sm:min-w-[140px] max-sm:flex-1", className)}>
      <Search size={18} className="pointer-events-none absolute left-3 text-foreground" aria-hidden="true" />
      <input
        type="search"
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-[39px] w-full rounded-lg border border-border bg-card pl-[37px] pr-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring sm:w-[215px] max-sm:text-base"
      />
    </label>
  );
}

/** Opens the page's filter dialog. `active` is the number of filters currently applied. */
export function FilterButton({ onClick, active = 0 }: { onClick: () => void; active?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(TOOL, "min-w-[87px] gap-2 border border-[#1d59bd] bg-filter px-3.5 font-semibold text-white shadow-[0_2px_3px_#163d9714] hover:-translate-y-px hover:brightness-110")}
    >
      <ListFilter size={18} strokeWidth={2.2} />
      Filter
      {active > 0 && (
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[11px] font-bold text-[#1951b5]">{active}</span>
      )}
    </button>
  );
}

export function DownloadButton({ onClick, loading, disabled, label = "Download" }: { onClick: () => void; loading?: boolean; disabled?: boolean; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      aria-label={label}
      title={label}
      className={cn(TOOL, "w-10 border border-border bg-card text-foreground hover:bg-tint")}
    >
      {loading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
    </button>
  );
}

const PRIMARY = cn(TOOL, "gap-1.5 bg-primary px-3.5 font-semibold text-primary-foreground hover:-translate-y-px hover:brightness-110");

/** The page's one main action, for example "Create user". */
export function PrimaryAction({
  children,
  href,
  onClick,
  icon = <Plus size={18} />,
  disabled,
  type = "button",
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  icon?: ReactNode;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  if (href) {
    return (
      <Link href={href} className={PRIMARY}>
        {icon}
        {children}
      </Link>
    );
  }
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={PRIMARY}>
      {icon}
      {children}
    </button>
  );
}

/** Quiet bordered button for secondary actions in a toolbar or panel. */
export function GhostAction({ className, ...props }: ComponentProps<"button">) {
  return <button type="button" {...props} className={cn(TOOL, "gap-2 border border-border bg-card px-3.5 text-foreground hover:bg-tint", className)} />;
}

export function ToolSelect({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      {...props}
      className={cn("h-[39px] max-w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-ring", className)}
    />
  );
}
