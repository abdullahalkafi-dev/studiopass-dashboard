"use client";

import Link from "next/link";
import { DateText, StatusCell, idOf, useStationZone } from "@/components/campaigns/shared";
import type { ChannelPoll } from "@/components/campaigns/channel-polls-list";
import { endOf, startOf, type Challenge } from "@/components/challenges/challenge-info";
import { FeatureUnavailable } from "@/components/shared/feature-unavailable";
import { KpiCard, KpiRow } from "@/components/shared/kpi-card";
import { EmptyRow, Panel, TableWrap } from "@/components/va/pieces";
import { useRole } from "@/contexts/role-context";
import { useGetChallengeStatsQuery, useGetChallengesQuery } from "@/features/challenge/challengeApi";
import { useGetChannelPollsQuery } from "@/features/channelPoll/channelPollApi";
import { useChannelType } from "@/hooks/use-channel-type";
import { count, tableDate } from "@/utils/table-format";

const LATEST = 5;

export default function ChannelAnalyticsPage() {
  const role = useRole();
  const { stationCategory } = useChannelType();
  const allowed = role === "super_admin" || role === "partner_admin" || (role === "station_admin" && stationCategory === "channel");
  const zoneOf = useStationZone();
  const { data: statsData } = useGetChallengeStatsQuery(undefined, { skip: !allowed });
  const { data: challengeData, isLoading: challengesLoading } = useGetChallengesQuery({ page: 1, limit: LATEST }, { skip: !allowed });
  const { data: pollData, isLoading: pollsLoading } = useGetChannelPollsQuery({ page: 1, limit: LATEST }, { skip: !allowed });
  const { data: activePolls } = useGetChannelPollsQuery({ page: 1, limit: 1, status: "active" }, { skip: !allowed });

  if (!allowed) return <FeatureUnavailable title="Channel analytics is not available" message="These numbers are for channels and the admins who manage them." backHref="/" backLabel="Go to Dashboard" />;

  const stats = statsData?.data;
  const challenges: Challenge[] = challengeData?.data ?? [];
  const polls: ChannelPoll[] = pollData?.data ?? [];

  return (
    <>
      <KpiRow>
        <KpiCard label="Challenges" value={count(stats?.total)} />
        <KpiCard label="Active challenges" value={count(stats?.active)} />
        <KpiCard label="Challenge participants" value={count(stats?.totalParticipants)} />
        <KpiCard label="Channel polls" value={count(pollData?.meta?.total)} />
        <KpiCard label="Active channel polls" value={count(activePolls?.meta?.total)} />
      </KpiRow>
      <div className="grid items-start gap-4 2xl:grid-cols-2">
        <Panel title="Latest challenges" action={<Link href="/channels/challenges" className="text-[13px] text-link hover:underline">View all</Link>}>
          <TableWrap boxed>
            <table className="min-w-[560px]">
              <thead><tr><th>Challenge</th><th>Participants</th><th>Starts</th><th>Ends</th><th>Status</th></tr></thead>
              <tbody>
                {challenges.map((c) => (
                  <tr key={idOf(c)}>
                    <td><Link href={`/channels/challenges/${idOf(c)}`} className="text-link hover:underline">{c.title}</Link></td>
                    <td>{count(c.totalParticipants ?? 0)}</td>
                    <td><DateText>{tableDate(startOf(c), zoneOf(c.station))}</DateText></td>
                    <td><DateText>{tableDate(endOf(c), zoneOf(c.station))}</DateText></td>
                    <td><StatusCell status={c.status} /></td>
                  </tr>
                ))}
                {!challenges.length && <EmptyRow colSpan={5}>{challengesLoading ? "Loading challenges…" : "No challenges yet."}</EmptyRow>}
              </tbody>
            </table>
          </TableWrap>
        </Panel>
        <Panel title="Latest channel polls" action={<Link href="/channels/polls" className="text-[13px] text-link hover:underline">View all</Link>}>
          <TableWrap boxed>
            <table className="min-w-[560px]">
              <thead><tr><th>Poll</th><th>Votes</th><th>Starts</th><th>Ends</th><th>Status</th></tr></thead>
              <tbody>
                {polls.map((p) => (
                  <tr key={idOf(p)}>
                    <td><Link href={`/channels/polls/${idOf(p)}`} className="text-link hover:underline">{p.title}</Link></td>
                    <td>{count(p.totalVotes ?? 0)}</td>
                    <td><DateText>{tableDate(p.startDate, zoneOf(p.station))}</DateText></td>
                    <td><DateText>{tableDate(p.endDate, zoneOf(p.station))}</DateText></td>
                    <td><StatusCell status={p.status} /></td>
                  </tr>
                ))}
                {!polls.length && <EmptyRow colSpan={5}>{pollsLoading ? "Loading channel polls…" : "No channel polls yet."}</EmptyRow>}
              </tbody>
            </table>
          </TableWrap>
        </Panel>
      </div>
    </>
  );
}
