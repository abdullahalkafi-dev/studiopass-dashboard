"use client";

import { Area, CartesianGrid, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Panel } from "@/components/va/pieces";
import type { DashboardActivity } from "@/features/dashboard/dashboardApi";
import { count, money } from "@/utils/table-format";
import { figure, NOT_AVAILABLE } from "./parts";

const GREEN = "#5fb365";
const AMBER = "#d99b16";
const PURPLE = "#8a5cf0";
const hh = (hour: number) => String(hour).padStart(2, "0");

/** Five even steps from 0 to a round number at or above the highest value. */
export function fiveSteps(max: number): number[] {
  const raw = Math.max(1, max / 5);
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 1.2, 1.4, 1.6, 2, 2.5, 3, 4, 5, 6, 8, 10].map((n) => n * power).find((n) => n >= raw && Number.isInteger(n)) ?? Math.ceil(raw);
  return [0, 1, 2, 3, 4, 5].map((i) => i * step);
}

const short = (n: number) => (n >= 1e6 ? `${Number((n / 1e6).toFixed(2))}M` : n >= 1000 ? `${Number((n / 1000).toFixed(2))}K` : String(n));

interface Point {
  hour: number;
  collections: number | null;
  messages: number | null;
  creditUsage: number | null;
}

function HourTip({ active, payload, withMoney }: { active?: boolean; payload?: readonly { payload?: Point }[]; withMoney: boolean }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2.5 text-xs shadow-lg">
      <p className="mb-1.5 font-semibold">{hh(point.hour)}:00 to {hh(point.hour)}:59</p>
      {([[GREEN, "Collections", withMoney ? money(point.collections) : NOT_AVAILABLE], [PURPLE, "Credit usage", point.creditUsage === null ? NOT_AVAILABLE : money(point.creditUsage)], [AMBER, "Messages", figure(point.messages)]] as const).map(([color, label, value]) => (
        <p key={label} className="flex items-center gap-2 leading-5">
          <span className="h-2 w-3 rounded-[6px]" style={{ background: color }} />
          <span className="text-muted-foreground">{label}</span>
          <strong className="ml-auto pl-4 font-semibold">{value}</strong>
        </p>
      ))}
    </div>
  );
}

function Key({ color, children, off, dashed }: { color: string; children: string; off?: boolean; dashed?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="h-2 w-5 rounded-[6px]" style={{ background: dashed ? `repeating-linear-gradient(90deg, ${color} 0 6px, transparent 6px 9px)` : color, opacity: off ? 0.35 : 1 }} />
      {children}
    </span>
  );
}

/** Today by hour: money collected and credit used on the left axis, incoming messages on the right axis. */
export function HourlyChart({ activity }: { activity: DashboardActivity }) {
  const withMoney = activity.totals.collections !== null;
  const withMessages = activity.totals.messages !== null;
  const withUsage = activity.totals.creditUsage !== null;
  // Hours that have not happened yet are left out, so the line does not drop to 0 after the present hour
  const points: Point[] = activity.hourly.map((h) => {
    const happened = h.hour <= activity.currentHour;
    return { hour: h.hour, collections: happened ? h.collections : null, messages: happened ? h.messages : null, creditUsage: happened ? h.creditUsage : null };
  });
  const left = fiveSteps(Math.max(0, ...points.map((p) => Math.max(p.collections ?? 0, p.creditUsage ?? 0))));
  const right = fiveSteps(Math.max(0, ...points.map((p) => p.messages ?? 0)));
  const today = activity.hourly.reduce((sum, h) => ({ c: sum.c + (h.collections ?? 0), m: sum.m + (h.messages ?? 0), u: sum.u + (h.creditUsage ?? 0) }), { c: 0, m: 0, u: 0 });
  const dot = (color: string) => (activity.currentHour === 0 ? { r: 4, fill: color, strokeWidth: 0 } : false);
  const missing = !withMoney
    ? activity.collectionsUnavailable === "not_linked_to_station"
      ? "Collections are unavailable for one station: a top-up belongs to the listener, not to a station."
      : "Collections are unavailable right now. Reload the page to try again."
    : !withMessages
      ? "Messages are unavailable right now. Reload the page to try again."
      : !withUsage
        ? "Credit usage is unavailable right now. Reload the page to try again."
        : null;

  return (
    <Panel
      className="mb-4"
      title="Hourly transactions · EAT"
      action={
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px]">
          <Key color={GREEN} off={!withMoney}>Collections · UGX (left)</Key>
          <Key color={AMBER} off={!withMessages}>Messages (right)</Key>
          <Key color={PURPLE} off={!withUsage} dashed>Credit usage · UGX (left)</Key>
        </div>
      }
    >
      <p className="-mt-2.5 text-[13px] text-muted-foreground">
        Today so far: {withMoney ? `${money(today.c)} collected` : "collections unavailable"} · {withUsage ? `${money(today.u)} credit used` : "credit usage unavailable"} · {withMessages ? `${count(today.m)} ${today.m === 1 ? "message" : "messages"}` : "messages unavailable"}
      </p>
      {missing && <p className="mt-1 text-[13px] text-muted-foreground">{missing}</p>}
      <div className="mt-4 h-[clamp(270px,26vw,410px)] w-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 12, right: 0, left: 0, bottom: 4 }}>
            <defs>
              {([["dash-money", GREEN], ["dash-messages", AMBER]] as const).map(([id, color]) => (
                <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.42} />
                  <stop offset="100%" stopColor={color} stopOpacity={0.12} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid stroke="var(--border)" yAxisId="money" />
            <XAxis dataKey="hour" tickFormatter={hh} interval="equidistantPreserveStart" minTickGap={6} tick={{ fontSize: 11, fill: "var(--foreground)" }} tickLine={false} axisLine={{ stroke: "var(--border)" }} tickMargin={8} />
            <YAxis yAxisId="money" domain={[0, left[5]]} ticks={left} tickFormatter={short} width={46} tick={withMoney || withUsage ? { fontSize: 11, fill: "var(--foreground)" } : false} tickLine={false} axisLine={false} />
            <YAxis yAxisId="messages" orientation="right" domain={[0, right[5]]} ticks={right} tickFormatter={short} width={42} tick={withMessages ? { fontSize: 11, fill: "var(--muted-foreground)" } : false} tickLine={false} axisLine={false} />
            <Tooltip content={(p) => <HourTip active={p.active} payload={p.payload as unknown as readonly { payload?: Point }[]} withMoney={withMoney} />} cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }} />
            {withMoney && <Area yAxisId="money" type="linear" dataKey="collections" stroke={GREEN} strokeWidth={3} fill="url(#dash-money)" dot={dot(GREEN)} activeDot={{ r: 4 }} isAnimationActive={false} />}
            {withMessages && <Area yAxisId="messages" type="linear" dataKey="messages" stroke={AMBER} strokeWidth={3} fill="url(#dash-messages)" dot={dot(AMBER)} activeDot={{ r: 4 }} isAnimationActive={false} />}
            {withUsage && <Area yAxisId="money" type="linear" dataKey="creditUsage" stroke={PURPLE} strokeWidth={2} strokeDasharray="6 4" fill="none" dot={dot(PURPLE)} activeDot={{ r: 4 }} isAnimationActive={false} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="sr-only relative">
        <table>
          <caption>Hourly transactions today, East Africa Time</caption>
          <thead>
            <tr><th>Hour</th><th>Collections</th><th>Credit usage</th><th>Messages</th></tr>
          </thead>
          <tbody>
            {points.filter((p) => p.hour <= activity.currentHour).map((p) => (
              <tr key={p.hour}><td>{hh(p.hour)}:00</td><td>{withMoney ? money(p.collections) : NOT_AVAILABLE}</td><td>{withUsage ? money(p.creditUsage) : NOT_AVAILABLE}</td><td>{figure(p.messages)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
