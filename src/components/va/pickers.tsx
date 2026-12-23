"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useGetStationsQuery } from "@/features/station/stationApi";
import { useGetShowsQuery } from "@/features/show/showApi";
import { CONTROL, Field, TextInput } from "./dialog";

export interface PickOption {
  value: string;
  label: string;
  hint?: string;
}

/** Text box that filters a list as you type. An empty box means "no choice". */
export function SearchSelect({
  value,
  onChange,
  options,
  placeholder = "Search or select",
  disabled,
  loading,
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  options: PickOption[];
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
  id?: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [cursor, setCursor] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const chosen = options.find((o) => o.value === value);
  const shown = text ?? chosen?.label ?? "";
  const matches = useMemo(() => {
    const q = (text ?? "").trim().toLowerCase();
    return (q ? options.filter((o) => `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(q)) : options).slice(0, 80);
  }, [options, text]);

  useEffect(() => {
    if (open) listRef.current?.querySelector(`[data-i="${cursor}"]`)?.scrollIntoView({ block: "nearest" });
  }, [cursor, open]);

  const pick = (o?: PickOption) => {
    onChange(o?.value ?? "");
    setText(null);
    setOpen(false);
  };

  return (
    <div className="relative">
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && matches[cursor] ? `${listId}-${cursor}` : undefined}
        autoComplete="off"
        disabled={disabled}
        value={shown}
        placeholder={loading ? "Loading…" : placeholder}
        onFocus={(e) => {
          setOpen(true);
          setCursor(0);
          e.target.select();
        }}
        onBlur={() => {
          if (text === "") onChange("");
          setText(null);
          setOpen(false);
        }}
        onChange={(e) => {
          setText(e.target.value);
          setCursor(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setCursor((c) => Math.min(matches.length - 1, c + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setCursor((c) => Math.max(0, c - 1));
          } else if (e.key === "Enter" && open) {
            e.preventDefault();
            pick(text === "" ? undefined : matches[cursor]);
          } else if (e.key === "Escape" && open) {
            e.stopPropagation();
            e.nativeEvent.stopImmediatePropagation();
            setText(null);
            setOpen(false);
          }
        }}
        className={cn(CONTROL, "h-[45px]")}
      />
      {open && !disabled && (
        <ul
          id={listId}
          ref={listRef}
          role="listbox"
          className="absolute inset-x-0 top-full z-10 mt-1 max-h-56 overflow-y-auto rounded-lg border border-border bg-popover p-1 text-[13px] font-normal shadow-lg"
        >
          {matches.map((o, i) => (
            <li
              key={o.value}
              id={`${listId}-${i}`}
              data-i={i}
              role="option"
              aria-selected={o.value === value}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(o);
              }}
              onMouseEnter={() => setCursor(i)}
              className={cn("flex cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-2", i === cursor && "bg-tint", o.value === value && "font-semibold")}
            >
              <span className="min-w-0 truncate">{o.label}</span>
              {o.hint && <span className="shrink-0 text-xs text-muted-foreground">{o.hint}</span>}
            </li>
          ))}
          {matches.length === 0 && <li className="px-2.5 py-3 text-muted-foreground">{loading ? "Loading…" : "No match found."}</li>}
        </ul>
      )}
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rows = (res: any, key: string): any[] => (Array.isArray(res?.data) ? res.data : res?.data?.[key] ?? []);

/** Stations the signed-in person may see, searchable by name or code. */
export function StationPicker({ value, onChange, category, id }: { value: string; onChange: (id: string) => void; category?: string; id?: string }) {
  const { data, isFetching } = useGetStationsQuery({ limit: 100, category });
  const options = rows(data, "stations").map((s) => ({ value: s._id ?? s.id, label: s.name, hint: s.stationCode }));
  return <SearchSelect id={id} value={value} onChange={onChange} options={options} loading={isFetching} />;
}

/** Shows the signed-in person may see, limited to one station when given. */
export function ShowPicker({ value, onChange, station, id }: { value: string; onChange: (id: string) => void; station?: string; id?: string }) {
  const { data, isFetching } = useGetShowsQuery({ limit: 100, station: station || undefined });
  const options = rows(data, "shows").map((s) => ({ value: s._id ?? s.id, label: s.name, hint: s.station?.name }));
  return <SearchSelect id={id} value={value} onChange={onChange} options={options} loading={isFetching} />;
}

/** Start and end date with time, side by side. Values are datetime-local strings. */
export function PeriodFields({
  start,
  end,
  onChange,
  error,
  required = true,
}: {
  start: string;
  end: string;
  onChange: (v: { start: string; end: string }) => void;
  error?: string;
  required?: boolean;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Start date" required={required}>
        <TextInput type="datetime-local" value={start} max={end || undefined} onChange={(e) => onChange({ start: e.target.value, end })} />
      </Field>
      <Field label="End date" required={required} error={error}>
        <TextInput type="datetime-local" value={end} min={start || undefined} onChange={(e) => onChange({ start, end: e.target.value })} />
      </Field>
    </div>
  );
}
