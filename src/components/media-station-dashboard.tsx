"use client";

import { useEffect, useMemo, useState } from "react";
import { MessageSquare, Phone, Radio, Users } from "lucide-react";
import { MediaCalls, type Caller } from "@/components/features/dashboard/media-calls";
import { MediaMessages } from "@/components/features/dashboard/media-messages";
import { Bar, NOT_AVAILABLE, PanelLink, PanelNote, ShortcutLink, SmallPanel } from "@/components/features/dashboard/parts";
import { ShowHero } from "@/components/features/dashboard/show-hero";
import type { ChatThread } from "@/components/messages/parts";
import { KpiCard, KpiRow } from "@/components/shared/kpi-card";
import { PageTools } from "@/components/va/page-frame";
import { Panel } from "@/components/va/pieces";
import { useCallContext } from "@/contexts/call-context";
import { useGetStationCallsQuery } from "@/features/call/callApi";
import { useGetThreadsQuery } from "@/features/message/messageApi";
import { useGetPollsQuery } from "@/features/poll/pollApi";
import { useGetActiveShowQuery, useGetLiveStatsQuery, useGetShowsQuery } from "@/features/show/showApi";
import { useGetMyProfileQuery } from "@/features/user/userApi";
import { useSocketStatus } from "@/hooks/use-socket";
import { useTimezone } from "@/hooks/use-timezone";
import { useAppSelector } from "@/store/hooks";
import { count } from "@/utils/table-format";
import { formatClock12h, pickTimezone } from "@/utils/time-utils";

const BAR_COLORS = ["#f64967", "#ff972b", "#efbc24", "#37ae75", "#10bacc", "#2488ed", "#a459db"];
const NO_STATS = { incomingMessages: 0, calls: 0, waitingCalls: 0, successfulInteractions: 0, uncutCalls: 0 };

interface UpcomingShow {
  name: string;
  status?: string;
  startTime?: string;
}

const words = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");

export default function MediaStationDashboard() {
  const user = useAppSelector((state) => state.auth.user);
  const reduxTimezone = useTimezone();
  const { data: profileData } = useGetMyProfileQuery();
  const liveUser = profileData?.data || user;
  // Profile may return null timezone when country is not linked: merge with login/Redux
  const profileTimezone = profileData?.data?.timezone ?? liveUser?.station?.country?.timezone ?? null;
  const timezone = pickTimezone(profileTimezone, liveUser?.timezone, reduxTimezone);

  const stationId: string = liveUser?.stationId?._id || liveUser?.stationId?.toString() || user?.stationId || "";
  const stationName: string = liveUser?.stationName || liveUser?.station?.name || (user as { stationName?: string } | null)?.stationName || "Your station";
  const stationCategory: string = liveUser?.stationCategory || liveUser?.station?.category || "radio";

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const callCtx = useCallContext();

  // The socket pushes changes. While it is healthy polling is only a safety net (3x slower); when it is down, polling is the
  // only way new messages and calls show up, so it runs at the normal pace. Hidden tabs do not poll at all.
  const socketHealthy = useSocketStatus() === "connected";
  const poll = (ms: number) => (socketHealthy ? ms * 3 : ms);

  const activeShowQuery = useGetActiveShowQuery(stationId, { skip: !stationId, pollingInterval: poll(20000), skipPollingIfUnfocused: true });
  const activeShow = activeShowQuery.data?.data || null;
  const showId: string | undefined = activeShow?.id || activeShow?._id;
  const liveStatsQuery = useGetLiveStatsQuery(stationId, { skip: !stationId || !activeShow, pollingInterval: poll(15000), skipPollingIfUnfocused: true });
  const { data: showsData } = useGetShowsQuery({ station: stationId, limit: 10 }, { skip: !stationId });
  const threadsQuery = useGetThreadsQuery(
    { stationId, showId, todayOnly: true, page: 1, limit: 50 },
    { skip: !stationId || !activeShow, pollingInterval: poll(15000), skipPollingIfUnfocused: true },
  );
  const { data: pollsData } = useGetPollsQuery({ page: 1, limit: 1, station: stationId, status: "active" }, { skip: !stationId });
  const { data: serverCallsData } = useGetStationCallsQuery({ stationId, showId, todayOnly: true, status: "answered", limit: 50 }, { skip: !stationId || !activeShow });

  // The server tells us the exact end of the show and its own clock. Using the offset between
  // the server clock and this PC means a wrong studio PC clock can never switch shows early or late.
  const serverNow = activeShow?.serverTime ? Date.parse(activeShow.serverTime) : NaN;
  const serverSkewMs = Number.isNaN(serverNow) || !activeShowQuery.fulfilledTimeStamp ? 0 : serverNow - activeShowQuery.fulfilledTimeStamp;

  // Has the show that the API still reports as active already finished?
  const isPastShowEnd = useMemo(() => {
    if (!activeShow) return false;

    if (activeShow.endsAt) {
      const endsAt = Date.parse(activeShow.endsAt);
      if (!Number.isNaN(endsAt)) return now.getTime() + serverSkewMs >= endsAt;
    }

    // Fallback (response without endsAt): scheduled end time in the station timezone
    if (!activeShow.endTime) return false;
    try {
      const [endH, endM] = activeShow.endTime.split(":").map(Number);
      const [startH, startM] = (activeShow.startTime || "00:00").split(":").map(Number);
      const tzNow = new Date(now.toLocaleString("en-US", { timeZone: timezone || "UTC" }));
      const currentMinutes = tzNow.getHours() * 60 + tzNow.getMinutes();
      const endMinutes = endH * 60 + endM;
      const startMinutes = startH * 60 + startM;

      if (endMinutes > startMinutes) return currentMinutes >= endMinutes;
      // Overnight show (e.g. 22:00 to 02:00)
      if (endMinutes < startMinutes) return currentMinutes >= endMinutes && currentMinutes < startMinutes;
      return false;
    } catch {
      return false;
    }
  }, [now, activeShow, serverSkewMs, timezone]);

  const onShow = Boolean(activeShow) && !isPastShowEnd;

  // The moment the show ends, ask the server what is on air now (next show or standby)
  const { refetch: refetchActiveShow } = activeShowQuery;
  const { refetch: refetchLiveStats } = liveStatsQuery;
  useEffect(() => {
    if (isPastShowEnd) {
      refetchActiveShow();
      refetchLiveStats();
    }
  }, [isPastShowEnd, refetchActiveShow, refetchLiveStats]);

  // Off air there is nothing to count. On air, a figure that did not arrive is not shown as 0.
  const liveStats: typeof NO_STATS | undefined = onShow ? liveStatsQuery.data?.data?.stats : NO_STATS;
  const stat = (key: keyof typeof NO_STATS) => (liveStats ? count(liveStats[key] ?? 0) : liveStatsQuery.isError ? NOT_AVAILABLE : "…");
  const statSub = (onAir: string) => (onShow ? onAir : "No show on air");

  const allShows: UpcomingShow[] = showsData?.data || [];
  const nextShow = onShow ? null : allShows.find((s) => s.status === "Scheduled" || s.status === "Active") || allShows[0] || null;

  // Calls belong to the show on air only
  const serverCalls: Caller[] = onShow ? serverCallsData?.data || [] : [];
  const waitingCalls: Caller[] = onShow ? callCtx?.waitingCalls || [] : [];
  const myUserId = String((liveUser as { _id?: string })?._id || liveUser?.id || user?.id || "");
  const answeredCalls = serverCalls.filter((c) => c.status === "answered" && String((typeof c.handledBy === "object" ? c.handledBy?._id : c.handledBy) || "") === myUserId);
  // Live call: the one with audio in this browser, or (after a refresh) the one the server says we handle
  const activeCall: Caller | null = onShow ? callCtx?.activeCall || answeredCalls[0] || null : null;

  const threads: ChatThread[] = onShow ? threadsQuery.data?.data || [] : [];

  const activePoll = pollsData?.data?.[0] || null;
  const options: { label: string; votes?: number }[] = activePoll?.options || [];
  const pollTotal: number = options.reduce((sum, o) => sum + (o.votes || 0), 0) || activePoll?.totalVotes || 0;

  const facts =
    onShow && activeShow ? (
      <>
        <span>{activeShow.startTime} – {activeShow.endTime}</span>
        <span aria-hidden="true">·</span>
        {activeShow.days?.length > 0 && (
          <>
            <span>{(activeShow.days as string[]).map((d) => words(d).slice(0, 3)).join(" · ")}</span>
            <span aria-hidden="true">·</span>
          </>
        )}
        <span>Host: {activeShow.presenter?.fullName || activeShow.presenterName || "Not named"}</span>
      </>
    ) : nextShow ? (
      <span>Starts at {nextShow.startTime}</span>
    ) : (
      <span>Calls, listener messages and polls for your station.</span>
    );

  return (
    <>
      <PageTools>
        <strong className="px-1 text-sm font-semibold">{stationName}</strong>
        <span className="rounded-md border border-border px-2 py-1 text-xs capitalize text-muted-foreground">{stationCategory}</span>
      </PageTools>

      <ShowHero
        label={onShow ? "On the air now" : nextShow ? "Next show" : "Studio standby"}
        title={onShow && activeShow ? activeShow.name : nextShow ? nextShow.name : "No show scheduled"}
        facts={facts}
        state={onShow ? "On air" : "Off air"}
        live={onShow}
        aside={
          <div className="sm:text-right">
            <p className="text-xs font-bold uppercase tracking-[1.2px] text-[#ffdb79]">Studio clock</p>
            <p className="mt-1.5 text-[26px] font-bold leading-9 tabular-nums">{formatClock12h(now, timezone)}</p>
            <p className="text-xs text-white/75">{timezone || "Station time"}</p>
          </div>
        }
      />

      <KpiRow>
        <KpiCard label="Messages" value={stat("incomingMessages")} sub={statSub("During this show today")} />
        <KpiCard label="Calls" value={stat("calls")} sub={statSub("During this show today")} />
        <KpiCard label="Waiting calls" value={waitingCalls.length > 0 ? count(waitingCalls.length) : stat("waitingCalls")} sub={waitingCalls.length > 0 ? "In the queue now" : "Queue empty"} />
        <KpiCard label="Successful interactions" value={stat("successfulInteractions")} sub={statSub("Answered calls and replied messages")} />
        <KpiCard label="Uncut calls" value={stat("uncutCalls")} sub={statSub("Finished without being cut")} />
      </KpiRow>

      {!socketHealthy && (
        <p role="status" className="mb-3 text-[13px] text-muted-foreground">Live updates are not connected. This page checks for new calls and messages every few seconds.</p>
      )}

      <div className="mb-4 grid gap-4 lg:grid-cols-12 min-[1200px]:gap-6">
        <MediaCalls className="lg:col-span-7" call={callCtx} active={activeCall} waiting={waitingCalls} showName={activeShow?.name} onShow={onShow} now={now.getTime()} />
        <MediaMessages
          key={showId ?? "off-air"}
          className="lg:col-span-5"
          stationId={stationId}
          threads={threads}
          timezone={timezone}
          onShow={onShow}
          loading={threadsQuery.isLoading}
          failed={threadsQuery.isError}
          onRetry={threadsQuery.refetch}
          pollingInterval={poll(10000)}
        />
      </div>

      <div className="mb-6 grid gap-4 min-[871px]:grid-cols-2 min-[1200px]:gap-6">
        <Panel title="Show poll" action={<PanelLink href="/campaigns/polls">All polls</PanelLink>}>
          {activePoll ? (
            <>
              <p className="text-sm font-semibold">{activePoll.question}</p>
              <p className="mt-0.5 text-[13px] text-muted-foreground">{count(pollTotal)} {pollTotal === 1 ? "vote" : "votes"}</p>
              <ul className="mt-3 space-y-2.5">
                {options.map((o, i) => {
                  const votes = o.votes || 0;
                  return (
                    <li key={o.label || i} className="grid grid-cols-[minmax(0,110px)_1fr_90px] items-center gap-3 text-[13px]">
                      <span className="[overflow-wrap:anywhere]">{o.label}</span>
                      <Bar value={votes} max={pollTotal} color={BAR_COLORS[i % BAR_COLORS.length]} />
                      <span className="text-right tabular-nums">
                        {count(votes)} <span className="text-muted-foreground">({pollTotal ? Math.round((votes / pollTotal) * 100) : 0}%)</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <PanelNote title="No poll is running">Your station admin creates the polls. A poll shows here while it is running.</PanelNote>
          )}
        </Panel>
        <SmallPanel title="Quick actions" className="self-start">
          <div className="flex flex-wrap gap-2.5">
            <ShortcutLink href="/station-management/shows" icon={<Radio size={18} />}>Shows</ShortcutLink>
            <ShortcutLink href="/calls" icon={<Phone size={18} />}>Calls</ShortcutLink>
            <ShortcutLink href="/messages" icon={<MessageSquare size={18} />}>Messages</ShortcutLink>
            <ShortcutLink href="/top-fans" icon={<Users size={18} />}>Top fans</ShortcutLink>
          </div>
        </SmallPanel>
      </div>
    </>
  );
}
