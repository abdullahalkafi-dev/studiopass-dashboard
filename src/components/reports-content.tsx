"use client";

import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { TablePagination } from "@/components/shared/table-pagination";
import { DialogCancel, DialogConfirm, Field, SelectInput, VaDialog } from "@/components/va/dialog";
import { PageTools } from "@/components/va/page-frame";
import { ButtonTabs, EmptyRow, Panel, StateBadge, TableWrap } from "@/components/va/pieces";
import { SearchSelect } from "@/components/va/pickers";
import { DownloadButton, FilterButton, ToolSelect } from "@/components/va/toolbar";
import { useRole } from "@/contexts/role-context";
import { useGetChannelPollsQuery } from "@/features/channelPoll/channelPollApi";
import { useGetCountriesQuery } from "@/features/country/countryApi";
import {
  useGetCallActivityQuery,
  useGetCampaignActivityQuery,
  useGetCampaignStatsQuery,
  useGetCountryRevenueQuery,
  useGetDashboardStatsQuery,
  useGetListenerActivityQuery,
  useGetMessageActivityQuery,
  useGetRevenueActivityQuery,
  useGetStationOverviewQuery,
} from "@/features/dashboard/dashboardApi";
import { useGetPartnersQuery } from "@/features/partner/partnerApi";
import { useGetStationsQuery } from "@/features/station/stationApi";
import { useChannelType } from "@/hooks/use-channel-type";
import { useAppSelector } from "@/store/hooks";
import { count, money, saveFile, toCsv } from "@/utils/table-format";

type Tab = "polls" | "revenue" | "messages" | "calls" | "listeners" | "campaigns";
type Group = "weekly" | "monthly" | "quarterly" | "yearly";
type Point = { label: string; value: number };

const TABS: Record<Tab, { label: string; color: string; unit: string; total: string }> = {
  polls: { label: "Polls & Voting", color: "#0abb90", unit: "Votes", total: "Total votes" },
  revenue: { label: "Revenue", color: "#5fb365", unit: "Revenue", total: "Total revenue" },
  messages: { label: "Messages", color: "#1682f8", unit: "Messages", total: "Total messages" },
  calls: { label: "Calls", color: "#9649ff", unit: "Calls", total: "Total calls" },
  listeners: { label: "Listener Activity", color: "#d99b16", unit: "Listeners", total: "Messages and calls" },
  campaigns: { label: "Campaign", color: "#f97836", unit: "Views", total: "Total campaign views" },
};
const RANGES: Record<string, string> = { "": "All time", "30days": "Last 30 days", "90days": "Last 90 days", month: "This month", quarter: "This quarter", year: "This year" };
const GROUPS: Record<Group, string> = { weekly: "Weekly", monthly: "Monthly", quarterly: "Quarterly", yearly: "Yearly" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PER_PAGE = 10;

/** "2026-12" or "2026-W51" from the API as a label for the chosen grouping */
function bucketLabel(date: string, group: Group): string {
  const [year, part = ""] = date.split("-");
  if (part.startsWith("W")) return `Week ${Number(part.slice(1))}, ${year}`;
  const month = Number(part);
  if (group === "yearly") return year;
  if (group === "quarterly") return `Q${Math.ceil(month / 3)} ${year}`;
  return `${MONTHS[month - 1] ?? part} ${year}`;
}

function toPoints(rows: { date: string; count?: number }[], group: Group): Point[] {
  const sums = new Map<string, number>();
  for (const r of rows) {
    const label = bucketLabel(r.date, group);
    sums.set(label, (sums.get(label) ?? 0) + (r.count ?? 0));
  }
  return Array.from(sums, ([label, value]) => ({ label, value }));
}

const compact = (n: number) => (n >= 10_000 ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n) : n.toLocaleString("en-US"));

function ReportChart({ points, color, unit, format, dim }: { points: Point[]; color: string; unit: string; format: (n: number) => string; dim: boolean }) {
  const axis = { fontSize: 12, fill: "var(--muted-foreground)" };
  return (
    <div className="h-[280px] transition-opacity" style={{ opacity: dim ? 0.5 : 1 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: "var(--border)" }} minTickGap={12} />
          <YAxis width={52} tick={axis} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={compact} />
          <Tooltip
            cursor={{ fill: "var(--tint)" }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg">
                  <p className="text-muted-foreground">{label}</p>
                  <p className="mt-1 flex items-center gap-2">
                    <span className="h-0.5 w-3 rounded" style={{ background: color }} />
                    <strong className="text-sm font-semibold text-foreground">{format(Number(payload[0].value ?? 0))}</strong>
                    <span className="text-muted-foreground">{unit}</span>
                  </p>
                </div>
              ) : null
            }
          />
          <Bar dataKey="value" name={unit} fill={color} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

interface Filters {
  range: string;
  country: string;
  partner: string;
  station: string;
}
const NO_FILTERS: Filters = { range: "", country: "", partner: "", station: "" };
type Named = { _id?: string; id?: string; name: string };
const idOf = (n: Named) => n._id ?? n.id ?? "";

function FilterDialog({ value, show, onApply, onClose }: { value: Filters; show: { country: boolean; partner: boolean; station: boolean }; onApply: (f: Filters) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(value);
  const { data: countriesData } = useGetCountriesQuery(undefined, { skip: !show.country });
  const { data: partnersData } = useGetPartnersQuery({ limit: 100, country: draft.country || undefined }, { skip: !show.partner });
  const { data: stationsData, isFetching } = useGetStationsQuery(
    { limit: 100, partner: draft.partner || undefined, country: draft.country || undefined },
    { skip: !show.station },
  );
  const active = Object.values(value).some(Boolean);
  const list = (data?: { data?: Named[] }) => (data?.data ?? []).map((n) => <option key={idOf(n)} value={idOf(n)}>{n.name}</option>);
  return (
    <VaDialog
      title="Filter"
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault();
        onApply(draft);
      }}
      footer={
        <>
          <DialogCancel onClick={active ? () => onApply(NO_FILTERS) : onClose}>{active ? "Clear filters" : "Cancel"}</DialogCancel>
          <DialogConfirm type="submit">Filter</DialogConfirm>
        </>
      }
    >
      <Field label="Period">
        <SelectInput value={draft.range} onChange={(e) => setDraft({ ...draft, range: e.target.value })}>
          {Object.entries(RANGES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </SelectInput>
      </Field>
      {show.country && (
        <Field label="Country">
          <SelectInput value={draft.country} onChange={(e) => setDraft({ ...draft, country: e.target.value, partner: "", station: "" })}>
            <option value="">All</option>
            {list(countriesData)}
          </SelectInput>
        </Field>
      )}
      {show.partner && (
        <Field label="Partner">
          <SelectInput value={draft.partner} onChange={(e) => setDraft({ ...draft, partner: e.target.value, station: "" })}>
            <option value="">All</option>
            {list(partnersData)}
          </SelectInput>
        </Field>
      )}
      {show.station && (
        <Field label="Station" htmlFor="report-station">
          <SearchSelect
            id="report-station"
            value={draft.station}
            onChange={(station) => setDraft({ ...draft, station })}
            options={((stationsData?.data ?? []) as Named[]).map((s) => ({ value: idOf(s), label: s.name }))}
            loading={isFetching}
          />
        </Field>
      )}
    </VaDialog>
  );
}

interface StationRow {
  stationName?: string;
  messagesToday?: number;
  deliveredMessages?: number;
  pendingMessages?: number;
  callsToday?: number;
  answeredCalls?: number;
  missedCalls?: number;
  activeListeners?: number;
  activeCampaigns?: number;
  totalCampaignViews?: number;
}
interface CountryRow {
  countryName?: string;
  stations?: number;
  revenue?: number;
  messages?: number;
}
interface PollRow {
  title: string;
  categories?: { nominees?: unknown[] }[];
  totalVotes?: number;
  billingMode?: string;
  creditCost?: number;
  status?: string;
}

type Cell = string | number;
interface Report {
  title: string;
  head: string[];
  rows: Cell[][];
  /** Set when the figures do not follow the chosen period */
  allTime?: boolean;
}

function buildReport(tab: Tab, countries: CountryRow[], stations: StationRow[], polls: PollRow[]): Report {
  const byStation = (title: string, head: string[], pick: (s: StationRow) => (number | undefined)[], allTime = false): Report => ({
    title,
    head: ["Station", ...head],
    rows: stations.map((s) => [s.stationName || "—", ...pick(s).map((n) => n ?? "Unavailable")]),
    allTime,
  });
  switch (tab) {
    case "revenue":
      return {
        title: "Revenue by country",
        head: ["Country", "Stations", "Revenue", "Messages and calls"],
        rows: countries.map((c) => [c.countryName || "Unknown", c.stations ?? "Unavailable", c.revenue ?? "Unavailable", c.messages ?? "Unavailable"]),
        allTime: true,
      };
    case "messages":
      return byStation("Messages by station", ["Messages", "Delivered", "Pending"], (s) => [s.messagesToday, s.deliveredMessages, s.pendingMessages]);
    case "calls":
      return byStation("Calls by station", ["Total calls", "Answered", "Missed"], (s) => [s.callsToday, s.answeredCalls, s.missedCalls]);
    case "listeners":
      return byStation("Listener activity by station", ["Active listeners", "Messages", "Calls"], (s) => [s.activeListeners, s.messagesToday, s.callsToday]);
    case "campaigns":
      return byStation("Campaigns by station", ["Active campaigns", "Total views"], (s) => [s.activeCampaigns, s.totalCampaignViews], true);
    case "polls":
      return {
        title: "Polls",
        head: ["Poll", "Categories", "Nominees", "Total votes", "Billing", "Status"],
        rows: polls.map((p) => [
          p.title,
          p.categories?.length ?? 0,
          (p.categories ?? []).reduce((n, c) => n + (c.nominees?.length ?? 0), 0),
          p.totalVotes ?? 0,
          p.billingMode === "credits" ? `${p.creditCost ?? 0} credit${p.creditCost === 1 ? "" : "s"}` : "Free",
          (p.status ?? "active").replace(/^./, (c) => c.toUpperCase()),
        ]),
        allTime: true,
      };
  }
}

export default function ReportsContent() {
  const role = useRole();
  const user = useAppSelector((s) => s.auth.user) as { partnerId?: string; stationId?: string } | null;
  const { isPollChannel, stationId: myStationId } = useChannelType();
  const isSuperAdmin = role === "super_admin";
  const isPartnerAdmin = role === "partner_admin";
  const isStationRole = !isSuperAdmin && !isPartnerAdmin;

  const [picked, setPicked] = useState<Tab | null>(null);
  const [pickedGroup, setGroup] = useState<Group>("monthly");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [page, setPage] = useState(1);

  const visible = (Object.keys(TABS) as Tab[]).filter((t) => (isPollChannel ? t !== "messages" && t !== "calls" : t !== "polls"));
  const tab = picked && visible.includes(picked) ? picked : visible[0];
  const info = TABS[tab];

  // The API returns weeks and months, at most 30 of them. Quarters and years are added up from the
  // months, which works for amounts but not for listeners: one listener can be active in many months.
  const groups: Group[] = [
    ...(filters.range && filters.range !== "year" ? (["weekly"] as const) : []),
    "monthly",
    ...(tab === "listeners" ? [] : (["quarterly", "yearly"] as const)),
  ];
  const group = groups.includes(pickedGroup) ? pickedGroup : "monthly";

  const scope = {
    country: filters.country || undefined,
    partnerId: (isPartnerAdmin ? user?.partnerId : filters.partner) || undefined,
    stationId: (isStationRole ? user?.stationId || myStationId : filters.station) || undefined,
    dateRange: filters.range || undefined,
  };
  const series = { ...scope, period: group === "weekly" ? "weekly" : "monthly" };
  const stats = useGetDashboardStatsQuery(scope, { skip: tab === "campaigns" || tab === "polls" });
  const revenue = useGetRevenueActivityQuery(series, { skip: tab !== "revenue" });
  const messages = useGetMessageActivityQuery(series, { skip: tab !== "messages" });
  const calls = useGetCallActivityQuery(series, { skip: tab !== "calls" });
  const listeners = useGetListenerActivityQuery(series, { skip: tab !== "listeners" });
  const campaigns = useGetCampaignActivityQuery(series, { skip: tab !== "campaigns" });
  const campaignStats = useGetCampaignStatsQuery(scope, { skip: tab !== "campaigns" });
  const countryRevenue = useGetCountryRevenueQuery(scope, { skip: tab !== "revenue" });
  const stations = useGetStationOverviewQuery(scope, { skip: tab === "revenue" || tab === "polls" });
  const polls = useGetChannelPollsQuery({ station: scope.stationId, limit: 100 }, { skip: tab !== "polls" });

  const pollRows: PollRow[] = polls.data?.data ?? [];
  const report = buildReport(tab, countryRevenue.data?.data ?? [], stations.data?.data ?? [], pollRows);
  const chart = { polls, revenue, messages, calls, listeners, campaigns }[tab];
  const table = tab === "revenue" ? countryRevenue : tab === "polls" ? polls : stations;
  const points = tab === "polls" ? pollRows.map((p) => ({ label: p.title, value: p.totalVotes ?? 0 })) : toPoints(chart.data?.data ?? [], group);

  const s = stats.data?.data as { totalRevenue: number | null; totalMessages: number | null; totalCalls: number | null } | undefined;
  const total: Record<Tab, number | null | undefined> = {
    polls: polls.data ? pollRows.reduce((n, p) => n + (p.totalVotes ?? 0), 0) : undefined,
    revenue: s?.totalRevenue,
    messages: s?.totalMessages,
    calls: s?.totalCalls,
    listeners: s && s.totalMessages !== null && s.totalCalls !== null ? s.totalMessages + s.totalCalls : null,
    campaigns: campaignStats.data?.data?.campaignViews,
  };
  const format = (n?: number | null) => (tab === "revenue" ? money(n) : count(n));
  const cell = (v: Cell, column: number): ReactNode => {
    if (tab === "polls" && column === 5) return <StateBadge on={v === "Active"}>{v}</StateBadge>;
    if (typeof v === "string") return v;
    return tab === "revenue" && column === 2 ? money(v) : count(v);
  };

  const pages = Math.max(1, Math.ceil(report.rows.length / PER_PAGE));
  const current = Math.min(page, pages);
  const shown = report.rows.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const range = RANGES[filters.range];

  const download = () => {
    const chartRange = tab === "polls" ? RANGES[""] : range;
    saveFile(
      toCsv([
        [report.title, report.allTime ? RANGES[""] : range],
        report.head,
        ...report.rows,
        [],
        [tab === "polls" ? "Votes by poll" : `${GROUPS[group]} ${info.unit.toLowerCase()}`, chartRange],
        [tab === "polls" ? "Poll" : "Period", info.unit],
        ...points.map((p) => [p.label, p.value]),
      ]),
      `report-${tab}.csv`,
    );
    toast.success("Report downloaded.");
  };

  const active = [filters.range, filters.country, filters.partner, filters.station].filter(Boolean).length;

  return (
    <>
      <PageTools>
        <FilterButton onClick={() => setFiltering(true)} active={active} />
        <DownloadButton onClick={download} disabled={chart.isFetching || table.isFetching || (!report.rows.length && !points.length)} label="Download report" />
      </PageTools>

      <ButtonTabs<Tab>
        label="Report"
        items={visible.map((id) => ({ id, label: TABS[id].label }))}
        value={tab}
        onChange={(t) => { setPicked(t); setPage(1); }}
      />

      <Panel
        className="mb-5"
        title={tab === "polls" ? "Votes by poll" : `${info.unit} over time`}
        action={
          tab !== "polls" && (
            <ToolSelect aria-label="Group by" value={group} onChange={(e) => setGroup(e.target.value as Group)}>
              {groups.map((g) => <option key={g} value={g}>{GROUPS[g]}</option>)}
            </ToolSelect>
          )
        }
      >
        <p className="-mt-2 mb-4 flex flex-wrap items-baseline gap-x-2.5 text-[13px] text-muted-foreground">
          <strong className="text-[26px] font-[650] leading-[39px] tracking-[-0.8px] text-foreground">{format(total[tab])}</strong>
          {info.total} · {tab === "polls" ? RANGES[""] : range}
        </p>
        {points.length ? (
          <ReportChart points={points} color={info.color} unit={info.unit} format={format} dim={chart.isFetching} />
        ) : (
          <p className="grid h-[280px] place-items-center text-center text-[13px] text-muted-foreground">
            {chart.isFetching ? "Loading chart…" : chart.isError ? "The chart could not be loaded. Please try again." : "Nothing was recorded in this period."}
          </p>
        )}
      </Panel>

      <h2 className="mb-3 text-[17px] font-semibold leading-[25.5px] tracking-[-0.25px]">
        {report.title}
        {report.allTime && filters.range && <span className="ml-2 text-[13px] font-normal tracking-normal text-muted-foreground">All time, not limited to the chosen period</span>}
      </h2>
      <TableWrap>
        <table className="min-w-[640px]" aria-busy={table.isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              {report.head.map((h) => <th key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, i) => (
              <tr key={i}>
                <td>{(current - 1) * PER_PAGE + i + 1}</td>
                {row.map((v, c) => <td key={c}>{cell(v, c)}</td>)}
              </tr>
            ))}
            {!shown.length && (
              <EmptyRow colSpan={report.head.length + 1}>
                {table.isFetching ? "Loading report…" : table.isError ? "The report could not be loaded. Please try again." : "No records found."}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={current} totalPages={pages} totalItems={report.rows.length} itemLabel="rows" setPg={setPage} shown={shown.length} />

      {filtering && (
        <FilterDialog
          value={filters}
          show={{ country: isSuperAdmin, partner: isSuperAdmin, station: !isStationRole }}
          onClose={() => setFiltering(false)}
          onApply={(f) => { setFilters(f); setPage(1); setFiltering(false); }}
        />
      )}
    </>
  );
}
