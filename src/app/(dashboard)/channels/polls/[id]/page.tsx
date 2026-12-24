"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Pencil, Power } from "lucide-react";
import { voteCost, type ChannelPoll } from "@/components/campaigns/channel-polls-list";
import { ClosePollDialog, EditPollDialog } from "@/components/campaigns/poll-actions";
import { PageMessage, ShareBar, StatusCell, countryOf, useStationZone } from "@/components/campaigns/shared";
import { DetailRow } from "@/components/va/dialog";
import { PageTools } from "@/components/va/page-frame";
import { Panel, TableWrap } from "@/components/va/pieces";
import { GhostAction } from "@/components/va/toolbar";
import { useGetChannelPollByIdQuery, useGetChannelPollResultsQuery } from "@/features/channelPoll/channelPollApi";
import { usePollAccess } from "@/hooks/use-poll-access";
import { resolveUrl } from "@/lib/utils";
import { count, tableDate } from "@/utils/table-format";

interface CategoryResult {
  name: string;
  totalVotes: number;
  nominees?: { name: string; photo?: string; description?: string; voteCount: number; percentage: number }[];
}

export default function ChannelPollDetailPage() {
  const id = useParams().id as string;
  const { canCreateChannelPoll: canManage } = usePollAccess();
  const zoneOf = useStationZone();
  const [dialog, setDialog] = useState<"edit" | "close" | null>(null);
  const { data, isLoading } = useGetChannelPollByIdQuery(id);
  const { data: resultData, isLoading: resultsLoading, isError: resultsFailed } = useGetChannelPollResultsQuery(id);
  const poll: ChannelPoll | undefined = data?.data;
  const results: CategoryResult[] = resultData?.data?.results ?? [];

  if (isLoading) return <PageMessage>Loading poll…</PageMessage>;
  if (!poll) return <PageMessage href="/channels/polls" link="Go to Channel Polls">This poll could not be found. It may have been deleted.</PageMessage>;

  const timezone = countryOf(poll.station)?.timezone || zoneOf(poll.station);
  const target = { id, text: poll.title, description: poll.description };

  return (
    <>
      {canManage && (
        <PageTools>
          {poll.status === "active" && <GhostAction onClick={() => setDialog("close")} className="text-danger-ink"><Power size={17} />Close poll</GhostAction>}
          <GhostAction onClick={() => setDialog("edit")}><Pencil size={17} />Edit poll</GhostAction>
        </PageTools>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Panel title={poll.title} action={<StatusCell status={poll.status} />}>
          {poll.description && <p className="mb-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{poll.description}</p>}
          <div className="-mt-3.5">
            <DetailRow label="Total votes">{count(poll.totalVotes ?? 0)}</DetailRow>
            <DetailRow label="Channel">{poll.station?.name || "—"}{poll.station?.stationCode ? ` (${poll.station.stationCode})` : ""}</DetailRow>
            <DetailRow label="Categories">{poll.categories?.length ?? 0}</DetailRow>
            <DetailRow label="Cost per vote">{voteCost(poll)}</DetailRow>
            <DetailRow label="Starts">{tableDate(poll.startDate, timezone)}</DetailRow>
            <DetailRow label="Ends">{tableDate(poll.endDate, timezone)}</DetailRow>
            <DetailRow label="Time zone">{timezone}</DetailRow>
          </div>
        </Panel>
        <div className="min-w-0 space-y-4">
          {!results.length && (
            <Panel title="Results">
              <p className="text-sm text-muted-foreground">{resultsLoading ? "Loading results…" : resultsFailed ? "Results could not be loaded. Please try again." : "This poll has no categories."}</p>
            </Panel>
          )}
          {results.map((category, i) => (
            <Panel key={i} title={category.name} action={<span className="text-[13px] text-muted-foreground">{count(category.totalVotes)} votes</span>}>
              <TableWrap boxed>
                <table className="min-w-[460px]">
                  <thead>
                    <tr>
                      <th>S/N</th>
                      <th>Nominee</th>
                      <th>Votes</th>
                      <th>Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(category.nominees ?? []).map((n, j) => (
                      <tr key={j}>
                        <td>{j + 1}</td>
                        <td>
                          <span className="flex items-center gap-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {n.photo && <img src={resolveUrl(n.photo)} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-border object-cover" />}
                            <span className="min-w-0">
                              {n.name}
                              {n.description && <span className="block text-xs text-muted-foreground">{n.description}</span>}
                            </span>
                          </span>
                        </td>
                        <td>{count(n.voteCount)}</td>
                        <td className="w-[45%]"><ShareBar percent={n.percentage} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            </Panel>
          ))}
        </div>
      </div>
      {dialog === "edit" && <EditPollDialog kind="channel" poll={target} onClose={() => setDialog(null)} />}
      {dialog === "close" && <ClosePollDialog kind="channel" poll={target} onClose={() => setDialog(null)} />}
    </>
  );
}
