/** Formats shared by every table: one date style, one money style, one phone network label. */

function parts(iso: string | Date, timezone?: string) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return null;
  const out: Record<string, string> = {};
  for (const p of new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone || undefined,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d)) out[p.type] = p.value;
  return out;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "23-Dec-2026" in the given time zone */
export function tableDay(iso?: string | Date | null, timezone?: string): string {
  const p = iso ? parts(iso, timezone) : null;
  return p ? `${p.day}-${MONTHS[Number(p.month) - 1]}-${p.year}` : "—";
}

/** "23-Dec-2026 18:30" in the given time zone */
export function tableDate(iso?: string | Date | null, timezone?: string): string {
  const p = iso ? parts(iso, timezone) : null;
  return p ? `${tableDay(iso, timezone)} ${p.hour}:${p.minute}` : "—";
}

/** "UGX 1,200". Decimals only appear when the amount has them. */
export function money(amount?: number | null, currency = "UGX"): string {
  if (amount === undefined || amount === null || Number.isNaN(Number(amount))) return "—";
  const n = Number(amount);
  return `${currency} ${n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export function count(n?: number | null): string {
  return n === undefined || n === null ? "—" : Number(n).toLocaleString("en-US");
}

/** Value for <input type="datetime-local"> showing this moment in the given time zone */
export function toZonedInput(date: Date, timezone?: string): string {
  const p = parts(date, timezone);
  return p ? `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}` : "";
}

/** Reads a datetime-local value as a time in the given zone and returns the UTC ISO string */
export function fromZonedInput(value: string, timezone?: string, endOfMinute = false): string | undefined {
  if (!value) return undefined;
  const asUtc = new Date(`${value.length === 10 ? `${value}T00:00` : value}:00Z`);
  if (Number.isNaN(asUtc.getTime())) return undefined;
  const p = parts(asUtc, timezone);
  if (!p) return undefined;
  const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  const real = asUtc.getTime() - (shown - asUtc.getTime());
  return new Date(real + (endOfMinute ? 59_999 : 0)).toISOString();
}

/** Default filter period: the last 30 days up to the end of today */
export function last30Days(timezone?: string): { start: string; end: string } {
  const now = new Date();
  return {
    start: `${toZonedInput(new Date(now.getTime() - 30 * 864e5), timezone).slice(0, 10)}T00:00`,
    end: `${toZonedInput(now, timezone).slice(0, 10)}T23:59`,
  };
}

/** Saves text as a file in the browser */
export function saveFile(text: string, name: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([type.startsWith("text/csv") ? `\uFEFF${text}` : text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** CSV with quoted cells. Cells that a spreadsheet would run as a formula are kept as plain text. */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return rows
    .map((r) =>
      r
        .map((v) => {
          const s = String(v ?? "");
          const safe = /^[=@\t\r]/.test(s) || /^[+-](?![\d.])/.test(s) ? `'${s}` : s;
          return `"${safe.replace(/"/g, '""')}"`;
        })
        .join(","),
    )
    .join("\n");
}
