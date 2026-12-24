"use client";

import { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { CONTROL } from "@/components/va/dialog";
import { cn } from "@/lib/utils";

const HOURS = ["12", "01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11"];
/** Every minute, not 5 or 15 minute steps */
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));
const PERIODS = ["AM", "PM"] as const;
const PANEL_WIDTH = 280;

function to12Hour(time24: string): { hour: string; minute: string; period: "AM" | "PM" } {
  if (!time24) return { hour: "12", minute: "00", period: "AM" };
  const [h, m] = time24.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return {
    hour: String(hour12).padStart(2, "0"),
    minute: String(m).padStart(2, "0"),
    period,
  };
}

function to24Hour(hour: string, minute: string, period: "AM" | "PM"): string {
  let h = Number(hour);
  if (period === "AM" && h === 12) h = 0;
  else if (period === "PM" && h !== 12) h += 12;
  return `${String(h).padStart(2, "0")}:${minute}`;
}

interface TimePickerProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  error?: string;
  /** Hide the required asterisk on the label */
  optional?: boolean;
  disabled?: boolean;
  className?: string;
  align?: "left" | "right" | "auto";
}

export function TimePicker({
  value,
  onChange,
  label,
  placeholder = "HH:MM AM/PM",
  error,
  optional = false,
  disabled = false,
  className = "",
  align = "auto",
}: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const toggle = () => {
    if (!open && ref.current) {
      const left = ref.current.getBoundingClientRect().left;
      const box = ref.current.closest(".overflow-y-auto, .overflow-hidden, [role='dialog'], .bg-popover, .bg-card")?.getBoundingClientRect();
      const room = Math.min(window.innerWidth - left, box ? box.right - left : Infinity);
      setAlignRight(align === "right" || (align === "auto" && room < PANEL_WIDTH));
    }
    setOpen(!open);
  };

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <div
      className={cn("relative grid min-w-0 gap-1", className)}
      ref={ref}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          e.stopPropagation();
          close();
        }
      }}
    >
      {label && <PickerLabel required={!optional}>{label}</PickerLabel>}
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label ? `${label}: ${value ? formatTime12h(value) : "not set"}` : undefined}
        className={cn(CONTROL, "flex h-[45px] items-center justify-between gap-2 text-left", error && "border-danger-ink")}
      >
        <span className={value ? "" : "font-normal text-muted-foreground"}>{formatTime12h(value) || placeholder}</span>
        <Clock size={17} className="shrink-0 text-muted-foreground" />
      </button>
      {error && <p role="alert" className="text-xs text-danger-ink">{error}</p>}
      {open && (
        <TimePanel
          value={value}
          alignRight={alignRight}
          onPick={(time) => {
            onChange(time);
            close();
          }}
        />
      )}
    </div>
  );
}

function PickerLabel({ required, children }: { required: boolean; children: string }) {
  return (
    <span className="text-[13px] font-medium text-foreground">
      {children} {required && <span className="font-bold text-[#bf233c] dark:text-[#ff94a8]" aria-hidden="true">*</span>}
    </span>
  );
}

/** Mounted only while open, so it always starts from the saved time. */
function TimePanel({ value, alignRight, onPick }: { value: string; alignRight: boolean; onPick: (time: string) => void }) {
  const [start] = useState(() => to12Hour(value));
  const [hour, setHour] = useState(start.hour);
  const [minute, setMinute] = useState(start.minute);
  const [period, setPeriod] = useState(start.period);

  return (
    <div
      role="dialog"
      aria-label="Choose a time"
      className={cn("absolute top-full z-50 mt-1 flex items-end gap-2 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-[0_10px_40px_#08183330]", alignRight ? "right-0" : "left-0")}
    >
      <TimeColumn label="Hour" items={HOURS} value={hour} onChange={setHour} />
      <TimeColumn label="Min" items={MINUTES} value={minute} onChange={setMinute} />
      <div className="grid gap-2">
        <div role="group" aria-label="AM or PM" className="overflow-hidden rounded-lg border border-border">
          {PERIODS.map((p) => (
            <button key={p} type="button" aria-pressed={period === p} onClick={() => setPeriod(p)} className={cn("block h-10 w-[56px] text-sm", period === p ? "bg-primary font-semibold text-white" : "hover:bg-tint")}>
              {p}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => onPick(to24Hour(hour, minute, period))} className="h-[39px] rounded-lg bg-primary text-sm font-semibold text-white transition-[filter] hover:brightness-110">
          OK
        </button>
      </div>
    </div>
  );
}

function TimeColumn({ label, items, value, onChange }: { label: string; items: string[]; value: string; onChange: (v: string) => void }) {
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Scrolls this list only, never the page behind it
    const list = listRef.current;
    const chosen = list?.querySelector<HTMLElement>("[aria-pressed='true']");
    if (list && chosen) list.scrollTop = chosen.offsetTop - list.clientHeight / 2 + chosen.clientHeight / 2;
  }, []);
  return (
    <div className="grid gap-1 text-center">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div ref={listRef} role="group" aria-label={label} className="relative h-[180px] w-[60px] overflow-y-auto rounded-lg border border-border [scrollbar-width:thin]">
        {items.map((v) => (
          <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={cn("block h-9 w-full text-sm tabular-nums", value === v ? "bg-primary font-semibold text-white" : "hover:bg-tint")}>
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Format a 24h HH:mm string to display as "06:00 AM" etc.
 */
export function formatTime12h(time24: string): string {
  if (!time24) return "";
  const p = to12Hour(time24);
  return `${p.hour}:${p.minute} ${p.period}`;
}

/** Split "YYYY-MM-DDTHH:mm" into date + time parts */
export function splitDateTime(value: string): { date: string; time: string } {
  if (!value) return { date: "", time: "" };
  const [date, time] = value.split("T");
  return { date: date || "", time: (time || "").slice(0, 5) };
}

export function joinDateTime(date: string, time: string): string {
  if (!date) return "";
  const t = time && time.length >= 5 ? time.slice(0, 5) : "00:00";
  return `${date}T${t}`;
}

interface DateTimePickerProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  error?: string;
  min?: string;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  timezone?: string;
}

/**
 * Date + Time pair. Emits "YYYY-MM-DDTHH:mm" (same shape as native datetime-local).
 * Minutes use the shared TimePicker (00–59).
 */
export function DateTimePicker({
  value,
  onChange,
  label,
  error,
  min,
  disabled = false,
  className = "",
  placeholder = "Select time",
}: DateTimePickerProps) {
  const { date, time } = splitDateTime(value);
  const { date: minDate, time: minTime } = splitDateTime(min ?? "");

  return (
    <div className={cn("grid min-w-0 gap-1", className)}>
      {label && <PickerLabel required>{label}</PickerLabel>}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          type="date"
          aria-label={label ? `${label}: date` : "Date"}
          value={date}
          min={minDate || undefined}
          disabled={disabled}
          onChange={(e) => onChange(joinDateTime(e.target.value, time || "00:00"))}
          className={cn(CONTROL, "h-[45px]", error && "border-danger-ink")}
        />
        <TimePicker
          value={time}
          onChange={(next) => onChange(joinDateTime(date || new Date().toISOString().slice(0, 10), next))}
          placeholder={placeholder}
          optional
          disabled={disabled || !date}
        />
      </div>
      {/* The server checks the order of the times; this only tells the user what to expect */}
      {minTime && date === minDate && <p className="text-xs text-muted-foreground">Earliest today: {formatTime12h(minTime)}</p>}
      {error && <p role="alert" className="text-xs text-danger-ink">{error}</p>}
    </div>
  );
}
