"use client";

import { useState } from "react";
import { BarChart3, Building2, CreditCard, Mic, Radio, RadioTower, X } from "lucide-react";
import { KpiCard, KpiRow } from "@/components/shared/kpi-card";
import { PageHeading, PageTools } from "@/components/va/page-frame";
import { FilterButton, PrimaryAction, ToolSelect } from "@/components/va/toolbar";
import { DashboardFilterModal, DATE_PRESETS, type DashboardFilters } from "@/components/modals/dashboard-filter-modal";
import CustomerCareDashboard from "@/components/customer-care-dashboard";
import ChannelAdminDashboard from "@/components/channel-admin-dashboard";
import MediaStationDashboard from "@/components/media-station-dashboard";
import { CashFlow } from "@/components/features/dashboard/cash-flow";
import { DailyList } from "@/components/features/dashboard/daily-list";
import { DashboardSearch } from "@/components/features/dashboard/dashboard-search";
import { HourlyChart } from "@/components/features/dashboard/hourly-chart";
import { Bar, figure, NOT_AVAILABLE, OverviewError, OverviewLoading, PanelNote, ShortcutLink, SmallPanel } from "@/components/features/dashboard/parts";
import { useRole } from "@/contexts/role-context";
import { useGetCallOperationsStatsQuery, useGetDashboardStatsQuery, type ActivityFigures, type DashboardStatsResponse } from "@/features/dashboard/dashboardApi";
import { useGetCountriesQuery } from "@/features/country/countryApi";
import { useGetPartnersQuery } from "@/features/partner/partnerApi";
import { useGetStationsQuery } from "@/features/station/stationApi";
import { useGetMyProfileQuery } from "@/features/user/userApi";
import { useAppSelector } from "@/store/hooks";
import { tableDay } from "@/utils/table-format";

const SHORTCUTS = [
  { label: "Add partner", href: "/users/partner-admins/create", icon: Building2, roles: ["super_admin"] },
  { label: "Add station", href: "/station-management/create", icon: RadioTower, roles: ["super_admin", "partner_admin"] },
  { label: "Add presenter", href: "/users/presenters/create", icon: Mic, roles: ["super_admin", "partner_admin", "station_admin"] },
  { label: "Add show", href: "/station-management/shows/create", icon: Radio, roles: ["super_admin", "partner_admin", "station_admin"] },
  { label: "View reports", href: "/reports", icon: BarChart3, roles: ["super_admin", "partner_admin", "station_admin"] },
  { label: "Manage billing", href: "/billing", icon: CreditCard, roles: ["super_admin"] },
];

type Period = "week" | "month" | "quarter";
const idOf = (v: unknown): string | undefined => (v && typeof v === "object" ? (v as { _id?: string })._id : v ? String(v) : undefined);

export default function DashboardPage() {
  const role = useRole();
  const stored = useAppSelector((state) => state.auth.user);
  const { data: profile } = useGetMyProfileQuery();
  const user = profile?.data || stored;

  if (role === "media_station") return <MediaStationDashboard />;
  if (role === "customer_care") return <CustomerCareDashboard />;
  // The route sends presenters to My Show
  if (role === "presenter") return <p className="py-16 text-center text-sm text-muted-foreground">Open My Show from the menu.</p>;
  const category = user?.stationCategory || user?.station?.category;
  if (role === "station_admin" && (category === "channel" || category === "channels")) return <ChannelAdminDashboard />;

  return (
    <Overview
      role={role}
      ownStation={role === "station_admin" ? idOf(user?.stationId) : undefined}
      ownStationName={role === "station_admin" ? (user as { stationName?: string } | null)?.stationName : undefined}
      ownPartner={role === "partner_admin" ? idOf(user?.partnerId) : undefined}
    />
  );
}

function Overview({ role, ownStation, ownStationName, ownPartner }: { role: string; ownStation?: string; ownStationName?: string; ownPartner?: string }) {
  const isStation = role === "station_admin";
  const [filters, setFilters] = useState<DashboardFilters>({});
  const [filtering, setFiltering] = useState(false);
  const [period, setPeriod] = useState<Period>("week");

  const params = { ...filters, period, partnerId: ownPartner ?? filters.partnerId, stationId: ownStation ?? filters.stationId };
  const { data, isFetching, isError, error, refetch } = useGetDashboardStatsQuery(params);
  const calls = useGetCallOperationsStatsQuery(params);
  const stats = data?.data as DashboardStatsResponse | undefined;
  const stations = useGetStationsQuery({ partner: filters.partnerId, country: filters.country, limit: 100 }, { skip: isStation });
  const customDates = Boolean(filters.startDate || filters.endDate);

  return (
    <>
      <PageHeading note="East Africa Time" />
      <PageTools>
        <DashboardSearch />
        {isStation ? (
          ownStationName && <strong className="px-1 text-sm font-semibold">{ownStationName}</strong>
        ) : (
          <ToolSelect aria-label="Station" className="w-[165px] max-sm:flex-1" value={filters.stationId ?? ""} onChange={(e) => setFilters({ ...filters, stationId: e.target.value || undefined })}>
            <option value="">All stations</option>
            {((stations.data?.data ?? []) as Named[]).map((s) => (
              <option key={s.id ?? s._id} value={s.id ?? s._id}>{s.name}</option>
            ))}
          </ToolSelect>
        )}
        <ToolSelect
          aria-label="Period"
          className="max-sm:flex-1"
          value={customDates ? "custom" : (filters.dateRange ?? "")}
          onChange={(e) => setFilters({ ...filters, dateRange: e.target.value || undefined, startDate: undefined, endDate: undefined })}
        >
          <option value="">All time</option>
          {DATE_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
          {customDates && <option value="custom" disabled>Custom dates</option>}
        </ToolSelect>
        {!isStation && <FilterButton onClick={() => setFiltering(true)} active={activeCount(filters)} />}
        <PrimaryAction href="/station-management/shows/create">Add show</PrimaryAction>
      </PageTools>

      <FilterChips filters={filters} onChange={setFilters} />
      {filtering && (
        <DashboardFilterModal
          role={role}
          value={filters}
          onClose={() => setFiltering(false)}
          onApply={(f) => {
            setFilters(f);
            setFiltering(false);
          }}
        />
      )}

      {/* After a failed filter change the figures on screen would belong to the old filter, so they are not kept */}
      {isError && !isFetching ? (
        <OverviewError onRetry={refetch} message={(error as { data?: { message?: string } } | undefined)?.data?.message} />
      ) : stats ? (
        <div aria-busy={isFetching} className={isFetching ? "opacity-60 transition-opacity" : "transition-opacity"}>
          <Figures stats={stats} calls={calls} role={role} oneStation={Boolean(params.stationId)} period={period} onPeriod={setPeriod} busy={isFetching} />
        </div>
      ) : (
        <OverviewLoading />
      )}
    </>
  );
}

interface Named {
  id?: string;
  _id?: string;
  name: string;
}

const activeCount = (f: DashboardFilters) => [f.country, f.partnerId, f.stationId, f.dateRange || f.startDate || f.endDate].filter(Boolean).length;

function FilterChips({ filters, onChange }: { filters: DashboardFilters; onChange: (f: DashboardFilters) => void }) {
  const countries = useGetCountriesQuery(undefined, { skip: !filters.country });
  const partners = useGetPartnersQuery({}, { skip: !filters.partnerId });
  // Station and preset period already show in the title row, so only the rest get a chip
  if (!filters.country && !filters.partnerId && !filters.startDate && !filters.endDate) return null;

  const name = (rows: Named[] | undefined, id: string) => rows?.find((r) => r.id === id || r._id === id)?.name ?? "…";
  const from = filters.startDate && tableDay(`${filters.startDate}T12:00:00Z`, "UTC");
  const to = filters.endDate && tableDay(`${filters.endDate}T12:00:00Z`, "UTC");
  const dates = from && to ? `${from} to ${to}` : from ? `From ${from}` : to ? `Until ${to}` : "";
  const without = (...keys: (keyof DashboardFilters)[]) => onChange(Object.fromEntries(Object.entries(filters).filter(([k]) => !keys.includes(k as keyof DashboardFilters))));

  const chips = [
    filters.country && { text: `Country: ${name(countries.data?.data, filters.country)}`, clear: () => without("country") },
    filters.partnerId && { text: `Partner: ${name(partners.data?.data, filters.partnerId)}`, clear: () => without("partnerId") },
    dates && { text: `Period: ${dates}`, clear: () => without("dateRange", "startDate", "endDate") },
  ].filter((c): c is { text: string; clear: () => void } => Boolean(c));

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 text-[13px]">
      {chips.map((c) => (
        <button key={c.text} type="button" onClick={c.clear} aria-label={`Remove filter ${c.text}`} className="inline-flex min-h-[33px] items-center gap-2 rounded-lg border border-border bg-card px-3 hover:bg-tint">
          {c.text}
          <X size={14} aria-hidden="true" />
        </button>
      ))}
      <button type="button" onClick={() => onChange({})} className="min-h-[33px] px-2 font-medium text-link hover:underline">
        Clear filters
      </button>
    </div>
  );
}

const CALL_ROWS = [
  { key: "answeredCalls", label: "Answered", color: "#e5503c" },
  { key: "queuedCalls", label: "In queue", color: "#efa942" },
  { key: "rejectedCalls", label: "Cut or refunded", color: "#f9dc54" },
] as const;

type CallsResult = { data?: { data?: Partial<Record<(typeof CALL_ROWS)[number]["key"] | "totalCalls", number>> }; isLoading: boolean; isError: boolean };

function Figures({ stats, calls, role, oneStation, period, onPeriod, busy }: { stats: DashboardStatsResponse; calls: CallsResult; role: string; oneStation: boolean; period: Period; onPeriod: (p: Period) => void; busy: boolean }) {
  const isStation = role === "station_admin";
  const activity = stats.activity;
  const spark = (key: keyof ActivityFigures) => (activity?.hourly.some((h) => h[key]) ? activity.hourly.map((h) => h[key] ?? 0) : undefined);
  const daily = (key: keyof ActivityFigures) => (activity?.daily ?? []).map((d) => ({ date: d.date, value: d[key] }));
  const callOps = calls.isError ? undefined : calls.data?.data;
  const callTotal = callOps?.totalCalls ?? 0;
  const periodSelect = (
    <ToolSelect className="h-[33px] px-2 text-[13px]" value={period} onChange={(e) => onPeriod(e.target.value as Period)} aria-label="Days shown in the daily lists" disabled={busy}>
      <option value="week">Last 7 days</option>
      <option value="month">Last 28 days</option>
      <option value="quarter">Last 90 days</option>
    </ToolSelect>
  );

  return (
    <>
      <KpiRow>
        <KpiCard label="Messages" value={figure(stats.totalMessages)} sub={isStation ? "At this station" : "From listeners"} spark={spark("messages")} />
        <KpiCard label="Calls" value={figure(stats.totalCalls)} sub={isStation ? "At this station" : "From listeners"} />
        <KpiCard label="Listeners" value={figure(stats.totalListeners !== undefined ? stats.totalListeners : stats.totalUsers)} sub={stats.activeListeners === null ? "Active in 7 days: unavailable" : `${figure(stats.activeListeners)} active in last 7 days`} />
        {isStation ? (
          <KpiCard label="Active shows" value={figure(stats.activeShows)} sub="On the schedule" />
        ) : (
          <KpiCard label={role === "partner_admin" ? "Partner stations" : "Stations"} value={figure(stats.totalStations)} sub="Radio, TV and channels" />
        )}
        <KpiCard label="Revenue · UGX" value={figure(stats.totalRevenue)} sub="Paid credits used" spark={spark("creditUsage")} />
      </KpiRow>

      {activity && <HourlyChart activity={activity} />}

      <CashFlow cashFlow={stats.cashFlow ?? {}} refunds={activity?.refunds} oneStation={oneStation} />

      <div className="mb-6 grid gap-4 min-[871px]:grid-cols-2 min-[871px]:gap-6">
        {activity && (
          <>
            <DailyList
              title="Daily collections · UGX"
              days={activity.days}
              rows={daily("collections")}
              total={activity.totals.collections}
              unit="UGX"
              missing={activity.collectionsUnavailable === "not_linked_to_station" ? "A top-up belongs to the listener, not to a station, so collections can't be shown for one station." : undefined}
              action={periodSelect}
            />
            <DailyList title="Daily incoming messages" days={activity.days} rows={daily("messages")} total={activity.totals.messages} action={periodSelect} />
            <DailyList title="Daily credit usage · UGX" days={activity.days} rows={daily("creditUsage")} total={activity.totals.creditUsage} unit="UGX" action={periodSelect} />
          </>
        )}
            <div className="grid content-start gap-4 min-[871px]:gap-6">
              <SmallPanel title={callOps ? `Call operations · ${callTotal.toLocaleString("en-US")} ${callTotal === 1 ? "call" : "calls"}` : "Call operations"}>
                {callOps ? (
                  <ul>
                    {CALL_ROWS.map((r) => {
                      const n = callOps[r.key] ?? 0;
                      return (
                        <li key={r.key} className="grid h-8 grid-cols-[104px_1fr_84px] items-center gap-3 text-[13px]">
                          <span>{r.label}</span>
                          <Bar value={n} max={callTotal} color={r.color} />
                          <span className="tabular-nums">
                            {n.toLocaleString("en-US")} <span className="text-muted-foreground">({callTotal ? Math.round((n / callTotal) * 100) : 0}%)</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : calls.isLoading ? (
                  <p role="status" className="py-8 text-center text-[13px] text-muted-foreground">Loading calls…</p>
                ) : (
                  <PanelNote title={NOT_AVAILABLE}>The call figures could not be loaded. Reload the page to try again.</PanelNote>
                )}
              </SmallPanel>
              <SmallPanel title="Quick actions">
                <div className="flex flex-wrap gap-2.5">
                  {SHORTCUTS.filter((s) => s.roles.includes(role)).map(({ label, href, icon: Icon }) => (
                    <ShortcutLink key={href} href={href} icon={<Icon size={18} />}>{label}</ShortcutLink>
                  ))}
                </div>
              </SmallPanel>
            </div>
          </div>
    </>
  );
}
