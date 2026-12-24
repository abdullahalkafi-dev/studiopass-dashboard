"use client";

import { useEffect, useRef, useState } from "react";
import { SearchBox } from "@/components/va/toolbar";
import { EntityDetailsModal } from "@/components/support/entity-details-modal";
import { useSearchSupportEntitiesQuery } from "@/features/support/supportApi";
import { useDebounced } from "@/hooks/use-debounced";

interface Found {
  _id: string;
  fullName?: string;
  phone?: string;
  email?: string;
  role?: string;
  name?: string;
  category?: string;
  type?: string;
  paymentReference?: string;
  amount?: number;
  ticket?: string;
  msisdn?: string;
}

const words = (s?: string) => (s ?? "").replace(/_/g, " ");

const GROUPS: { key: string; type: string; title: string; max: number; line: (r: Found) => [string | undefined, string | undefined] }[] = [
  { key: "users", type: "user", title: "People", max: 5, line: (u) => [u.fullName || u.phone || u.email, words(u.role) || "listener"] },
  { key: "stations", type: "station", title: "Stations", max: 3, line: (s) => [s.name, words(s.category || s.type)] },
  { key: "transactions", type: "transaction", title: "Credit transactions", max: 3, line: (t) => [t.paymentReference || t._id, `${t.amount ?? 0} credits`] },
  { key: "statements", type: "statement", title: "Statements", max: 3, line: (s) => [s.ticket || s.msisdn, s.type] },
];

/** Finds people, stations, credit transactions and statements, and opens their details. */
export function DashboardSearch() {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<(Found & { entityType: string }) | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const query = useDebounced(text.trim(), 700);
  const { data, isFetching, isError } = useSearchSupportEntitiesQuery(query, { skip: query.length < 2 });

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const groups = GROUPS.map((g) => ({ ...g, rows: ((data?.data?.[g.key] ?? []) as Found[]).slice(0, g.max) })).filter((g) => g.rows.length > 0);
  const waiting = isFetching || query !== text.trim();

  return (
    <div
      ref={box}
      className="relative max-sm:w-full"
      onFocus={() => setOpen(true)}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      <SearchBox
        value={text}
        onChange={(v) => {
          setText(v);
          setOpen(true);
        }}
        placeholder="Search everything"
      />
      {open && text.trim().length >= 2 && (
        <div className="absolute left-0 top-full z-30 mt-1.5 max-h-[380px] w-full overflow-y-auto rounded-lg border border-border bg-popover p-1.5 shadow-lg sm:left-auto sm:right-0 sm:w-[340px]">
          {waiting ? (
            <p role="status" className="p-4 text-center text-[13px] text-muted-foreground">Searching…</p>
          ) : isError ? (
            <p role="alert" className="p-4 text-center text-[13px] text-danger-ink">The search did not work. Please try again.</p>
          ) : groups.length === 0 ? (
            <p className="p-4 text-center text-[13px] text-muted-foreground">Nothing found for &ldquo;{query}&rdquo;.</p>
          ) : (
            groups.map((g) => (
              <section key={g.key} aria-label={g.title} className="py-1">
                <h2 className="px-2.5 py-1 text-xs font-semibold text-muted-foreground">{g.title}</h2>
                {g.rows.map((r) => {
                  const [main, side] = g.line(r);
                  return (
                    <button
                      key={r._id}
                      type="button"
                      onClick={() => {
                        setChosen({ ...r, entityType: g.type });
                        setOpen(false);
                      }}
                      className="flex min-h-[38px] w-full items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-[13px] hover:bg-tint"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{main}</span>
                        {g.type === "user" && (r.email || r.phone) && (r.email || r.phone) !== main && (
                          <span className="block truncate text-xs text-muted-foreground">{r.email || r.phone}</span>
                        )}
                      </span>
                      <span className="shrink-0 text-xs capitalize text-muted-foreground">{side}</span>
                    </button>
                  );
                })}
              </section>
            ))
          )}
        </div>
      )}
      {chosen && <EntityDetailsModal entity={chosen} onClose={() => setChosen(null)} />}
    </div>
  );
}
