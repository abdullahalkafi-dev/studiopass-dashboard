"use client";

import { useEffect, useId, useRef, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

const SIZE = { sm: "max-w-[430px]", md: "max-w-[670px]", lg: "max-w-[900px]", xl: "max-w-[1200px]" };

/**
 * One dialog for the whole dashboard: title with a Close button, a rule, the content, and an optional
 * footer. Escape and a click on the backdrop close it. Pass `onSubmit` to make the body a form.
 */
export function VaDialog({
  open = true,
  title,
  onClose,
  children,
  footer,
  size = "md",
  onSubmit,
  note,
}: {
  open?: boolean;
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof SIZE;
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  note?: ReactNode;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusables = () =>
      Array.from(panel?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])') ?? []);
    if (!panel?.contains(document.activeElement)) {
      (panel?.querySelector<HTMLElement>("[data-autofocus]") ?? panel)?.focus();
    }
    const onKey = (e: KeyboardEvent) => {
      // Only the dialog on top reacts when one dialog opens another
      const all = document.querySelectorAll("[data-va-dialog]");
      if (all[all.length - 1] !== panel) return;
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
      }
      if (e.key === "Tab") {
        const items = focusables();
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const body = (
    <>
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border py-[13px]">
        <h2 id={titleId} className="min-w-0 text-[17px] font-semibold leading-[30px] tracking-[-0.25px] sm:text-xl">{title}</h2>
        <button type="button" onClick={onClose} className="inline-flex h-10 shrink-0 items-center gap-3 rounded-lg px-3.5 text-sm hover:bg-tint">
          <X size={19} />
          Close
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-[15px] overflow-y-auto py-[18px]">
        {note && <p className="text-xs leading-normal text-muted-foreground">{note}</p>}
        {children}
      </div>
      {footer && <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-border py-[13px]">{footer}</div>}
    </>
  );
  const frame = "flex max-h-[92dvh] flex-col px-[13px] sm:px-[25px]";

  return createPortal(
    <div
      className="va-main fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3 text-foreground"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-va-dialog=""
        className={cn("w-full overflow-hidden rounded-lg border border-border bg-card shadow-2xl outline-none", SIZE[size])}
      >
        {onSubmit ? (
          <form className={frame} onSubmit={onSubmit} noValidate>
            {body}
          </form>
        ) : (
          <div className={frame}>{body}</div>
        )}
      </div>
    </div>,
    document.body,
  );
}

export function DialogCancel({ children = "Cancel", ...props }: ComponentProps<"button">) {
  return (
    <button type="button" {...props} className="inline-flex h-[37px] items-center rounded-lg border border-border px-3.5 text-sm hover:bg-tint disabled:opacity-45">
      {children}
    </button>
  );
}

export function DialogConfirm({
  children,
  loading,
  tone = "primary",
  disabled,
  ...props
}: ComponentProps<"button"> & { loading?: boolean; tone?: "primary" | "danger" }) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || loading}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold text-white transition-[filter] hover:brightness-110 disabled:cursor-default disabled:opacity-45",
        tone === "danger" ? "bg-[#c23350]" : "bg-primary",
      )}
    >
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

/** Red star note shown on top of forms that have required fields. */
export function RequiredNote({ children = "Required fields." }: { children?: ReactNode }) {
  return (
    <p className="text-xs text-muted-foreground">
      <Star /> {children}
    </p>
  );
}

function Star() {
  return <span className="font-bold text-[#bf233c] dark:text-[#ff94a8]" aria-hidden="true">*</span>;
}

/** Label, control, then hint or error. Marks required fields with a red star. */
export function Field({
  label,
  required,
  hint,
  error,
  children,
  className,
  htmlFor,
}: {
  label: ReactNode;
  required?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  const Tag = htmlFor ? "div" : "label";
  return (
    <Tag className={cn("grid min-w-0 content-start gap-1 text-[13px] font-medium text-foreground", className)}>
      {htmlFor ? (
        <label htmlFor={htmlFor}>{label} {required && <Star />}</label>
      ) : (
        <span>{label} {required && <Star />}</span>
      )}
      {children}
      {hint && !error && <span className="text-xs font-normal text-muted-foreground">{hint}</span>}
      {error && <span role="alert" className="text-xs font-normal text-danger-ink">{error}</span>}
    </Tag>
  );
}

/** Same look for text inputs, selects and text areas inside forms. */
export const CONTROL =
  "w-full min-w-0 rounded-lg border border-border bg-card px-[13px] text-[13px] font-medium text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground focus:border-ring disabled:opacity-60 aria-invalid:border-danger-ink max-[850px]:text-base";

export function TextInput({ className, ...props }: ComponentProps<"input">) {
  return <input {...props} className={cn(CONTROL, "h-[45px]", className)} />;
}

export function SelectInput({ className, ...props }: ComponentProps<"select">) {
  return <select {...props} className={cn(CONTROL, "h-[45px]", className)} />;
}

export function TextArea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea {...props} className={cn(CONTROL, "min-h-[90px] resize-y py-2.5", className)} />;
}

/** Label on the left, value on the right, thin rule below. Used in detail dialogs. */
export function DetailRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 text-right font-[550] [overflow-wrap:anywhere]">{children}</span>
    </div>
  );
}
