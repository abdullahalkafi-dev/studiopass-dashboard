"use client";

import { useState } from "react";
import { BarChart3, FileText, Megaphone, MessageSquare, Trophy } from "lucide-react";
import { endOf, prizeText, type Challenge } from "@/components/challenges/challenge-info";
import { ChannelInbox } from "@/components/features/dashboard/channel-inbox";
import { DailyList } from "@/components/features/dashboard/daily-list";
import { HourlyChart } from "@/components/features/dashboard/hourly-chart";
import { Bar, figure, OverviewError, OverviewLoading, PanelLink, PanelNote, ShortcutLink, SmallPanel } from "@/components/features/dashboard/parts";
import type { ChatThread } from "@/components/messages/parts";
import { KpiCard, KpiRow } from "@/components/shared/kpi-card";
import { PageHeading, PageTools } from "@/components/va/page-frame";
import { Panel, StateBadge } from "@/components/va/pieces";
import { PrimaryAction, ToolSelect } from "@/components/va/toolbar";
import { useGetChallengesQuery } from "@/features/challenge/challengeApi";
import { useGetChannelPollsQuery } from "@/features/channelPoll/channelPollApi";
import { useGetDashboardStatsQuery, type ActivityFigures, type DashboardStatsResponse } from "@/features/dashboard/dashboardApi";
import { useGetThreadsQuery } from "@/features/message/messageApi";
import { useChannelType } from "@/hooks/use-channel-type";
import { useTimezone } from "@/hooks/use-timezone";
import { count, tableDate } from "@/utils/table-format";

type Period = "week" | "month" | "quarter";
const THREADS = 100;
const POLL_COLORS = ["#f64967", "#ff972b", "#efbc24", "#37ae75", "#10bacc", "#2488ed", "#a459db"];

interface ChannelPoll {
  _id?: string;
  id?: string;
  title: string;
  status: string;
  billingMode?: string;
  creditCost?: number;
  totalVotes?: number;
  categories?: { nominees?: unknown[] }[];
}

const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;
const words = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");

export default function ChannelAdminDashboard() {
  const { channelType, stationId, liveUser } = useChannelType();
  const timezone = useTimezone();
  const [period, setPeriod] = useState<Period>("week");
  const isChat = channelType === "message_chat";
  const isPolls = channelType === "polls";
  const isChallenges = channelType === "challenges";

  const { data, isFetching, isError, refetch } = useGetDashboardStatsQuery({ period });
  const stats = data?.data as DashboardStatsResponse | undefined;
  const polls = useGetChannelPollsQuery({ station: stationId }, { skip: !stationId || !isPolls });
  const challenges = useGetChallengesQuery({ station: stationId, status: "active", limit: 100 }, { skip: !stationId || !isChallenges });
  const threads = useGetThreadsQuery({ stationId, page: 1, limit: THREADS }, { skip: !stationId || !isChat });

  const pollRows: ChannelPoll[] | undefined = polls.data?.data;
  const challengeRows: Challenge[] | undefined = challenges.data?.data;
  const threadRows: ChatThread[] | undefined = threads.data?.data;
  const unreplied = threadRows?.filter((t) => (t.unrepliedCount ?? 0) > 0).length;
  const moreThreads = (threads.data?.meta?.total ?? 0) > THREADS;

  const stationName = (liveUser as { stationName?: string } | null)?.stationName;
  const activity = stats?.activity;
  const spark = (key: keyof ActivityFigures) => (activity?.hourly.some((h) => h[key]) ? activity.hourly.map((h) => h[key] ?? 0) : undefined);
  const daily = (key: keyof ActivityFigures) => (activity?.daily ?? []).map((d) => ({ date: d.date, value: d[key] }));
  const periodSelect = (
    <ToolSelect className="h-[33px] px-2 text-[13px]" value={period} onChange={(e) => setPeriod(e.target.value as Period)} aria-label="Days shown in the daily lists" disabled={isFetching}>
      <option value="week">Last 7 days</option>
      <option value="month">Last 28 days</option>
      <option value="quarter">Last 90 days</option>
    </ToolSelect>
  );

  const shortcuts = [
    isPolls
      ? { label: "Create poll", href: "/channels/polls/create", icon: BarChart3 }
      : isChallenges
        ? { label: "View challenges", href: "/channels/challenges", icon: Trophy }
        : { label: "View messages", href: "/messages", icon: MessageSquare },
    { label: "Status posts", href: "/campaigns/status-posts", icon: Megaphone },
    { label: "View reports", href: "/reports", icon: FileText },
  ];

  return (
    <>
      <PageHeading note="East Africa Time" />
      <PageTools>
        {stationName && <strong className="px-1 text-sm font-semibold">{stationName}</strong>}
        {isPolls ? (
          <PrimaryAction href="/channels/polls/create">Create poll</PrimaryAction>
        ) : isChat ? (
          <PrimaryAction href="/messages" icon={<MessageSquare size={18} />}>Open messages</PrimaryAction>
        ) : null}
      </PageTools>

      {!stats ? (
        isError && !isFetching ? <OverviewError onRetry={refetch} /> : <OverviewLoading cards={isChat || isPolls ? 4 : 3} />
      ) : (
        <>
          <KpiRow>
            {isPolls ? (
              <>
                <KpiCard label="Total votes" value={polls.isLoading ? "…" : figure(pollRows?.reduce((sum, p) => sum + (p.totalVotes ?? 0), 0))} sub="All channel polls" />
                <KpiCard label="Active polls" value={polls.isLoading ? "…" : figure(pollRows?.filter((p) => p.status === "active").length)} sub="Open for votes" />
              </>
            ) : isChallenges ? (
              <KpiCard label="Active challenges" value={challenges.isLoading ? "…" : figure(challenges.data ? (challenges.data.meta?.total ?? challengeRows?.length) : undefined)} sub="Open to listeners" />
            ) : (
              <>
                <KpiCard label="Messages" value={figure(stats.totalMessages)} sub="Received at this channel" spark={spark("messages")} />
                {isChat && <KpiCard label="Unreplied conversations" value={threads.isLoading ? "…" : figure(unreplied)} sub={moreThreads ? `Among the latest ${THREADS}` : "Waiting for a reply"} />}
              </>
            )}
            <KpiCard
              label="Listeners"
              value={figure(stats.totalListeners)}
              sub={stats.activeListeners === null ? "Active in 7 days: unavailable" : `${figure(stats.activeListeners)} active in last 7 days`}
            />
            <KpiCard label="Revenue · UGX" value={figure(stats.totalRevenue)} sub="Paid credits used" spark={spark("creditUsage")} />
          </KpiRow>

          {activity && <HourlyChart activity={activity} />}

          {isChat && (
            <ChannelInbox stationId={stationId} threads={threadRows ?? []} timezone={timezone} loading={threads.isLoading} failed={threads.isError} onRetry={threads.refetch} />
          )}

          {isPolls && (
            <div className="mb-4 grid gap-4 min-[871px]:grid-cols-[1.4fr_1fr] min-[871px]:gap-6">
              <Panel title="Channel polls" action={<PanelLink href="/channels/polls">All polls</PanelLink>}>
                {!pollRows ? (
                  <PanelNote title={polls.isError ? "Polls could not be loaded" : "Loading polls…"} />
                ) : pollRows.length === 0 ? (
                  <PanelNote title="No polls yet" action={<PrimaryAction href="/channels/polls/create">Create poll</PrimaryAction>}>
                    Create your first poll to start collecting votes.
                  </PanelNote>
                ) : (
                  <ul className="max-h-[360px] divide-y divide-border overflow-y-auto">
                    {pollRows.map((p) => {
                      const nominees = (p.categories ?? []).reduce((sum, c) => sum + (c.nominees?.length ?? 0), 0);
                      return (
                        <li key={p._id ?? p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                          <div className="min-w-0">
                            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                              {p.title}
                              <StateBadge on={p.status === "active"}>{words(p.status)}</StateBadge>
                            </p>
                            <p className="mt-0.5 text-[13px] text-muted-foreground">
                              {plural(p.categories?.length ?? 0, "category", "categories")} · {plural(nominees, "nominee")} · {plural(p.totalVotes ?? 0, "vote")}
                              {p.billingMode === "credits" && ` · Paid (${count(p.creditCost ?? 0)} credits)`}
                            </p>
                          </div>
                          <PanelLink href={`/channels/polls/${p._id ?? p.id}`}>View results</PanelLink>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Panel>
              <Panel title="Votes by poll">
                {!pollRows?.length ? (
                  <PanelNote title={polls.isError ? "Votes could not be loaded" : polls.isLoading ? "Loading votes…" : "No votes yet"} />
                ) : (
                  <ul className="max-h-[360px] overflow-y-auto">
                    {pollRows.map((p, i) => (
                      <li key={p._id ?? p.id} className="grid h-[35px] grid-cols-[minmax(0,110px)_1fr_60px] items-center gap-3 text-[13px]">
                        <span className="truncate" title={p.title}>{p.title}</span>
                        <Bar value={p.totalVotes ?? 0} max={Math.max(...pollRows.map((x) => x.totalVotes ?? 0))} color={POLL_COLORS[i % POLL_COLORS.length]} />
                        <span className="text-right tabular-nums">{count(p.totalVotes ?? 0)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          )}

          {isChallenges && (
            <Panel title="Active challenges" className="mb-4" action={<PanelLink href="/channels/challenges">All challenges</PanelLink>}>
              {!challengeRows ? (
                <PanelNote title={challenges.isError ? "Challenges could not be loaded" : "Loading challenges…"} />
              ) : challengeRows.length === 0 ? (
                <PanelNote title="No active challenges">Super admins and partner admins create challenges for your channel.</PanelNote>
              ) : (
                <ul className="max-h-[360px] divide-y divide-border overflow-y-auto">
                  {challengeRows.map((c) => (
                    <li key={c._id ?? c.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{c.title}</p>
                        <p className="mt-0.5 text-[13px] text-muted-foreground">
                          {prizeText(c)} · {plural(c.totalParticipants ?? 0, "participant")} · Ends {tableDate(endOf(c), timezone)}
                        </p>
                      </div>
                      <PanelLink href={`/channels/challenges/${c._id ?? c.id}`}>View</PanelLink>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}

          {activity && (
            <div className="mb-6 grid gap-4 min-[871px]:grid-cols-2 min-[871px]:gap-6">
              <DailyList title="Daily incoming messages" days={activity.days} rows={daily("messages")} total={activity.totals.messages} action={periodSelect} />
              <DailyList title="Daily credit usage · UGX" days={activity.days} rows={daily("creditUsage")} total={activity.totals.creditUsage} unit="UGX" action={periodSelect} />
            </div>
          )}

          <SmallPanel title="Quick actions">
            <div className="flex flex-wrap gap-2.5">
              {shortcuts.map(({ label, href, icon: Icon }) => (
                <ShortcutLink key={href} href={href} icon={<Icon size={18} />}>{label}</ShortcutLink>
              ))}
            </div>
          </SmallPanel>
        </>
      )}
    </>
  );
}
