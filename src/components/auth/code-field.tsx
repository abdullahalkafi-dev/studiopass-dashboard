"use client";

import { useId, type ComponentProps } from "react";
import { Loader2 } from "lucide-react";

/** Six digits from an authenticator app. */
export function CodeField({ value, onChange, disabled, label }: { value: string; onChange: (code: string) => void; disabled?: boolean; label: string }) {
  const id = useId();
  return (
    <div className="grid gap-2 text-sm font-medium">
      <label htmlFor={id}>
        {label} <span className="font-bold text-[#bf233c] dark:text-[#ff94a8]" aria-hidden="true">*</span>
      </label>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        placeholder="000000"
        required
        autoFocus
        data-autofocus
        disabled={disabled}
        className="h-[52px] w-full rounded-[9px] border border-[#ccd6df] bg-card pl-[0.4em] text-center text-2xl font-semibold tabular-nums tracking-[0.4em] text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground/50 focus:border-ring disabled:opacity-60 dark:border-border"
      />
    </div>
  );
}

/** Same button as "Sign in" on the login card. */
export function StepButton({ loading, disabled, children, ...props }: ComponentProps<"button"> & { loading?: boolean }) {
  return (
    <button
      type="submit"
      {...props}
      disabled={disabled || loading}
      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#173d68] text-sm font-semibold text-white hover:bg-[#375586] disabled:opacity-45 dark:bg-primary dark:hover:bg-primary-hover"
    >
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}
