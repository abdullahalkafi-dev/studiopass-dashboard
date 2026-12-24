"use client";

import Link from "next/link";
import { Counters } from "@/components/features/dashboard/counters";
import { NOT_AVAILABLE, PanelNote } from "@/components/features/dashboard/parts";
import { ShowHero } from "@/components/features/dashboard/show-hero";
import { listenerLabel, ListenerAvatar, previewText, threadKey, type ChatThread } from "@/components/messages/parts";
import { PageHeading, PageTools } from "@/components/va/page-frame";
import { AirBadge, DayPills, EmptyRow, Panel, StateBadge, TableWrap } from "@/components/va/pieces";
import { PrimaryAction } from "@/components/va/toolbar";
import { useGetThreadsQuery } from "@/features/message/messageApi";
import { useGetMyShowsQuery, type MyShowItem, type MyShowsResponse } from "@/features/show/showApi";
import { useGetStatementKPIsQuery } from "@/features/statement/statementApi";
import { useCategory } from "@/hooks/use-category";
import { useTimezone } from "@/hooks/use-timezone";
import { useAppSelector } from "@/store/hooks";
import { count, tableDate } from "@/utils/table-format";

const RECENT = 5;
const TYPE: Record<string, string> = { radio: "Radio", tv: "TV", channel: "Channel" };
const EAST_AFRICA = ["Africa/Kampala", "Africa/Nairobi", "Africa/Dar_es_Salaam", "Africa/Addis_Ababa"];
const zoneName = (timezone?: string) => (!timezone ? "" : EAST_AFRICA.includes(timezone) ? "EAT" : timezone);

/** The server masks numbers for presenters. A full number is still hidden here. */
function maskPhone(phone: string): string {
  if (!phone || phone.includes("*") || phone.length < 8) return phone;
  const plus = phone.startsWith("+") ? "+" : "";
  const digits = phone.slice(plus.length);
  return `${plus}${digits.slice(0, 4)}${"*".repeat(Math.max(1, digits.length - 7))}${digits.slice(-3)}`;
}

const span = (minutes: number) => (minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`);
const hours = (s: MyShowItem) => `${s.startTime} – ${s.endTime}`;

/** "Starts in 2h 5m" or "45m remaining", when the server gives it */
function countdown(s: MyShowItem): string {
  if (s.status === "Scheduled" && s.nextStartTime?.minutesUntil != null) return `Starts in ${span(s.nextStartTime.minutesUntil)}`;
  if (s.status === "Active" && s.timeRemainingMinutes != null && s.timeRemainingMinutes > 0) return `${span(s.timeRemainingMinutes)} remaining`;
  return "";
}

const rank = (status?: string) => (status === "Active" ? 0 : status === "Scheduled" ? 1 : 2);
/** Active first, then the soonest scheduled one, then the rest */
const sortShows = (shows: MyShowItem[]) =>
  [...shows].sort((a, b) => rank(a.status) - rank(b.status) || (a.nextStartTime?.minutesUntil ?? Number.MAX_SAFE_INTEGER) - (b.nextStartTime?.minutesUntil ?? Number.MAX_SAFE_INTEGER));

function ShowState({ status }: { status?: string }) {
  if (status === "Active") return <AirBadge state="On air" />;
  return <StateBadge on={false}>{status || "Inactive"}</StateBadge>;
}

const SECTION = "text-[17px] font-semibold leading-[25.5px] tracking-[-0.25px]";

export default function PresenterMyShowContent() {
  const { data: apiData, isLoading, isError, refetch } = useGetMyShowsQuery(undefined, { pollingInterval: 30000, skipPollingIfUnfocused: true });
  const result = apiData?.data as MyShowsResponse | undefined;
  const user = useAppSelector((state) => state.auth.user);
  const stationId = user?.stationId || "";
  const timezone = useTimezone();
  const { category } = useCategory();

  const currentShow = result?.currentShow || null;
  // Listener messages belong to the running show: the server gives a presenter nothing else
  const threadsQuery = useGetThreadsQuery({ stationId, page: 1, limit: 100 }, { skip: !stationId || !currentShow, pollingInterval: 30000, skipPollingIfUnfocused: true });
  const kpis = useGetStatementKPIsQuery({});

  if (isLoading) return <p role="status" className="py-11 text-center text-[13px] text-muted-foreground">Loading your show…</p>;
  if (isError && !result) {
    return (
      <Panel>
        <PanelNote title="Your show could not be loaded" action={<button type="button" onClick={() => refetch()} className="min-h-[33px] text-sm font-medium text-link hover:underline">Try again</button>}>
          Check the connection and try again.
        </PanelNote>
      </Panel>
    );
  }
  if (!result || !result.assigned) {
    return (
      <Panel>
        <PanelNote title="Not assigned">You are not assigned to any show yet. Ask your station admin to add you to a show.</PanelNote>
      </Panel>
    );
  }

  const allShows = sortShows(result.allShows || []);
  const featured = result.currentShow || result.nextShow || allShows[0] || null;
  const onAir = Boolean(result.currentShow) || featured?.status === "Active";
  const stationName = featured?.station?.name || (user as { stationName?: string } | null)?.stationName || "Your station";
  const presenterName = featured?.presenter?.fullName || (user as { fullName?: string } | null)?.fullName || "Presenter";

  const threads: ChatThread[] = currentShow ? threadsQuery.data?.data || [] : [];
  const recent = threads.slice(0, RECENT);
  const messages = threads.reduce((sum, t) => sum + (t.count || 0), 0);
  // Counts only: presenters see no money figures
  const figure = (n?: number) => (kpis.data ? count(n ?? 0) : kpis.isError ? NOT_AVAILABLE : "…");
  const messageCount = !currentShow ? "0" : threadsQuery.data ? count(messages) : threadsQuery.isError ? NOT_AVAILABLE : "…";

  return (
    <>
      <PageHeading title="My Show" crumbs={[{ label: stationName }, { label: presenterName }]} />
      <PageTools>
        <PrimaryAction href="/presenter/messages" icon={null}>Open messages</PrimaryAction>
      </PageTools>

      {featured ? (
        <ShowHero
          label={onAir ? "Current show" : "Assigned show"}
          title={featured.name}
          facts={
            <>
              <span>{hours(featured)} {zoneName(featured.timezone)}</span>
              <span aria-hidden="true">·</span>
              <span>{featured.days.map((d) => d.charAt(0).toUpperCase() + d.slice(1, 3)).join(" · ")}</span>
              {countdown(featured) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{countdown(featured)}</span>
                </>
              )}
            </>
          }
          state={onAir ? "On air" : featured.status === "Inactive" ? "Off air · Inactive" : "Off air"}
          live={onAir}
        />
      ) : (
        <ShowHero label="Assigned show" title="No show now" facts={<span>Check your assigned shows below or ask your station admin.</span>} state="Off air" />
      )}

      <Counters
        fill
        items={[
          { label: onAir ? "Messages (live show)" : "Messages", value: messageCount },
          { label: "Listener statements", value: figure(kpis.data?.data?.totalInteractions) },
          { label: "Calls", value: figure(kpis.data?.data?.totalCalls) },
        ]}
      />

      <div className="mb-[18px] mt-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className={SECTION}>Recent listener messages</h2>
        <Link href="/presenter/messages" className="inline-flex h-[37px] items-center rounded-lg border border-border bg-card px-4 text-sm hover:bg-tint">All messages</Link>
      </div>
      <TableWrap boxed stickyActions>
        <table className="min-w-[860px]" aria-busy={threadsQuery.isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Listener</th>
              <th>Message</th>
              <th>Type</th>
              <th>{zoneName(timezone) === "EAT" ? "Received · EAT" : "Received"}</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((t, i) => {
              const name = listenerLabel({ ...t, msisdn: maskPhone(t.msisdn) });
              const isNew = (t.unrepliedCount ?? 0) > 0;
              return (
                <tr key={threadKey(t)}>
                  <td>{i + 1}</td>
                  <td>
                    <span className="flex items-center gap-2.5 whitespace-nowrap">
                      <ListenerAvatar name={name} src={t.listenerAvatar} />
                      {name}
                    </span>
                  </td>
                  <td className="min-w-[220px]"><span className="line-clamp-2 [overflow-wrap:anywhere]">{previewText(t.lastMessage) || "-"}</span></td>
                  <td>{TYPE[category] ?? "Radio"}</td>
                  <td className="whitespace-nowrap">{tableDate(t.lastTime, timezone)}</td>
                  <td><StateBadge on={isNew}>{isNew ? "New" : "Replied"}</StateBadge></td>
                  <td>
                    <Link href="/presenter/messages" aria-label={`Open messages from ${name}`} className="inline-flex h-9 items-center rounded-lg bg-[#e3ac12] px-3.5 text-[13px] font-semibold text-white hover:brightness-105">
                      Open
                    </Link>
                  </td>
                </tr>
              );
            })}
            {!recent.length && (
              <EmptyRow colSpan={7}>
                {!currentShow ? "Messages appear here while your show is live." : threadsQuery.isLoading ? "Loading messages…" : threadsQuery.isError ? "Messages could not be loaded. Please try again." : "No messages for this show yet."}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>

      <h2 className={`mb-[18px] mt-7 ${SECTION}`}>Assigned shows · {count(allShows.length)}</h2>
      <TableWrap boxed>
        <table className="min-w-[760px]">
          <thead>
            <tr>
              <th>S/N</th>
              <th>Show</th>
              <th>Station</th>
              <th>Time</th>
              <th>Days</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {allShows.map((s, i) => (
              <tr key={String(s.id)}>
                <td>{i + 1}</td>
                <td>{s.name}</td>
                <td>{s.station?.name || "-"}</td>
                <td className="whitespace-nowrap">
                  {hours(s)} {zoneName(s.timezone)}
                  {countdown(s) && <span className="block text-xs text-muted-foreground">{countdown(s)}</span>}
                </td>
                <td><DayPills days={s.days} /></td>
                <td><ShowState status={s.status} /></td>
              </tr>
            ))}
            {!allShows.length && <EmptyRow colSpan={6}>No assigned shows found.</EmptyRow>}
          </tbody>
        </table>
      </TableWrap>
    </>
  );
}
