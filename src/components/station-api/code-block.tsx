"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Copied.");
  } catch {
    toast.error("This could not be copied. Select it and copy it by hand.");
  }
}

function CopyButton({ text, label, className }: { text: string; label: string; className?: string }) {
  return (
    <button type="button" onClick={() => copyText(text)} aria-label={label} title={label} className={cn("grid h-[33px] w-[33px] shrink-0 place-items-center rounded-lg border border-border bg-card text-foreground hover:bg-tint", className)}>
      <Copy size={17} />
    </button>
  );
}

/** Code sample with a copy button. */
export function CodeBlock({ code, copyLabel, wrap, className }: { code: string; copyLabel: string; wrap?: boolean; className?: string }) {
  return (
    <div className={cn("relative rounded-lg border border-border bg-background", className)}>
      <pre className={cn("max-h-[420px] overflow-auto p-3.5 pr-14 text-xs leading-relaxed text-foreground", wrap && "whitespace-pre-wrap break-all")}>{code}</pre>
      <CopyButton text={code} label={copyLabel} className="absolute right-2 top-2" />
    </div>
  );
}

export function InlineCode({ children }: { children: string }) {
  return <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">{children}</code>;
}
