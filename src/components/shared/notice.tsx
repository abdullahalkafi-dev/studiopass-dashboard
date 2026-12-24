import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";

const BUTTON = "inline-flex h-[39px] items-center justify-center gap-2 rounded-lg px-3.5 text-sm";

export const NOTICE_BUTTON = {
  main: `${BUTTON} bg-primary font-semibold text-white transition-[filter] hover:brightness-110`,
  quiet: `${BUTTON} border border-border bg-card text-foreground hover:bg-tint`,
};

/** Centred message used when a page or a section has nothing else to show. */
export function Notice({ title, message, icon = <CircleAlert size={24} />, children }: { title?: ReactNode; message?: ReactNode; icon?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-16 text-center">
      <span className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-tint text-link" aria-hidden="true">{icon}</span>
      {title && <h2 className="text-[17px] font-semibold leading-[25.5px] tracking-[-0.25px]">{title}</h2>}
      {message && <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{message}</p>}
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2.5">{children}</div>}
    </div>
  );
}
