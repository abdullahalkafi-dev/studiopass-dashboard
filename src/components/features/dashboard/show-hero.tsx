import type { ReactNode } from "react";

/** Navy block that says which show this is and whether it is on air. */
export function ShowHero({ label, title, facts, state, live, aside }: { label: string; title: string; facts?: ReactNode; state?: string; live?: boolean; aside?: ReactNode }) {
  return (
    <section
      aria-label={label}
      className="mb-5 flex flex-wrap items-center justify-between gap-5 rounded-xl border border-border px-5 py-6 text-white sm:px-[30px] sm:py-[33px]"
      style={{ background: "linear-gradient(115deg,#122748,#214a76)" }}
    >
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-[1.2px] text-[#ffdb79]">{label}</p>
        <h2 className="mt-[11px] text-[22px] font-bold leading-8 tracking-[-0.4px] [overflow-wrap:anywhere]">{title}</h2>
        {facts && <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm">{facts}</p>}
        {state && (
          <p className="mt-0.5 flex items-center gap-2 text-sm font-semibold">
            {live && <span className="h-2 w-2 rounded-full bg-[#ff5a78] motion-safe:animate-pulse" aria-hidden="true" />}
            {state}
          </p>
        )}
      </div>
      {aside}
    </section>
  );
}
