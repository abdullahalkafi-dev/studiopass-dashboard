"use client";

import type { ComponentProps, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** Form text on this page is a little larger than in dialogs. */
export const FIELD = "gap-0 text-sm font-normal";
export const INPUT = "text-sm font-normal";

export function SaveButton({ children = "Save changes", loading, disabled, className, ...props }: ComponentProps<"button"> & { loading?: boolean }) {
  return (
    <button
      type="submit"
      {...props}
      disabled={disabled || loading}
      className={cn(
        "inline-flex h-10 items-center gap-2 justify-self-start rounded-lg bg-[var(--tab-active)] px-3.5 text-sm font-semibold text-white transition-[filter] hover:brightness-110 disabled:cursor-default disabled:opacity-45",
        className,
      )}
    >
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

export function ToggleRow({ title, description, checked, onChange, disabled }: { title: string; description?: ReactNode; checked: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <label className={cn("flex items-center justify-between gap-4 rounded-[10px] px-[15px] py-[13px]", disabled ? "cursor-default" : "cursor-pointer")}>
      <span className="min-w-0">
        <span className="block text-sm">{title}</span>
        {description && <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="block h-[22px] w-[38px] shrink-0 cursor-pointer appearance-none rounded-[20px] bg-border p-0.5 transition-colors before:block before:h-[18px] before:w-[18px] before:rounded-full before:bg-white before:transition-transform before:content-[''] checked:bg-[#009fea] checked:before:translate-x-4 disabled:cursor-default disabled:opacity-60"
      />
    </label>
  );
}

export function FormError({ children }: { children?: ReactNode }) {
  return children ? <p role="alert" className="text-[13px] text-danger-ink">{children}</p> : null;
}

/** The server's own message when it sent one. */
export function serverMessage(err: unknown, fallback: string): string {
  const message = (err as { data?: { message?: unknown } } | undefined)?.data?.message;
  return typeof message === "string" && message ? message : fallback;
}
