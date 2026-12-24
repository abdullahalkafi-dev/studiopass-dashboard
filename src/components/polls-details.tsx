"use client";

import { useState } from "react";
import { Pencil, Power } from "lucide-react";
import { ClosePollDialog, EditPollDialog } from "@/components/campaigns/poll-actions";
import { PageMessage, ShareBar, StatusCell, useStationZone } from "@/components/campaigns/shared";
import type { StationPoll } from "@/components/campaigns/station-polls-list";
import { DetailRow } from "@/components/va/dialog";
import { PageTools } from "@/components/va/page-frame";
import { EmptyRow, Panel, TableWrap } from "@/components/va/pieces";
import { GhostAction } from "@/components/va/toolbar";
import { useGetPollByIdQuery } from "@/features/poll/pollApi";
import { usePollAccess } from "@/hooks/use-poll-access";
import { resolveUrl } from "@/lib/utils";
import { count, tableDate } from "@/utils/table-format";

const percentOf = (votes: number, total: number) => (total > 0 ? Math.round((votes / total) * 100) : 0);

function timeLeft(iso: string): string {
  const minutes = Math.floor((new Date(iso).getTime() - Date.now()) / 60_000);
  if (minutes <= 0) return "ended";
  const hours = Math.floor(minutes / 60);
  return hours > 24 ? `${Math.floor(hours / 24)}d ${hours % 24}h left` : `${hours}h ${minutes % 60}m left`;
}

export default function PollsDetails({ id }: { id: string }) {
  const { canCreateQuickPoll: canManage } = usePollAccess();
  const zoneOf = useStationZone();
  const [dialog, setDialog] = useState<"edit" | "close" | null>(null);
  const { data, isLoading } = useGetPollByIdQuery(id);
  const poll: StationPoll | undefined = data?.data;

  if (isLoading) return <PageMessage>Loading poll…</PageMessage>;
  if (!poll) return <PageMessage href="/campaigns/polls" link="Go to Polls">This poll could not be found. It may have been deleted.</PageMessage>;

  const timezone = zoneOf(poll.station);
  const options = poll.options ?? [];
  const total = poll.totalVotes ?? 0;
  const top = Math.max(0, ...options.map((o) => o.votes));
  const leaders = options.filter((o) => o.votes === top);
  const leading = total > 0 && leaders.length ? `${leaders.length === 1 ? leaders[0].label : "Tie"} (${percentOf(top, total)}%)` : "No votes yet";
  const target = { id, text: poll.question };

  return (
    <>
      {canManage && (
        <PageTools>
          {poll.status === "active" && <GhostAction onClick={() => setDialog("close")} className="text-danger-ink"><Power size={17} />Close poll</GhostAction>}
          <GhostAction onClick={() => setDialog("edit")}><Pencil size={17} />Edit poll</GhostAction>
        </PageTools>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Panel title={poll.question} action={<StatusCell status={poll.status} />}>
          <div className="-mt-3.5">
            <DetailRow label="Total votes">{count(total)}</DetailRow>
            <DetailRow label="Leading option">{leading}</DetailRow>
            <DetailRow label="Options">{options.length}</DetailRow>
            <DetailRow label="Station">{poll.station?.name || "—"}{poll.station?.stationCode ? ` (${poll.station.stationCode})` : ""}</DetailRow>
            {poll.show?.name && <DetailRow label="Show">{poll.show.name}</DetailRow>}
            <DetailRow label="Created">{tableDate(poll.createdAt, timezone)}</DetailRow>
            <DetailRow label="Expires">{poll.expiresAt ? `${tableDate(poll.expiresAt, timezone)} (${timeLeft(poll.expiresAt)})` : "No expiry"}</DetailRow>
            <DetailRow label="Time zone">{timezone}</DetailRow>
          </div>
        </Panel>
        <Panel title="Results">
          <TableWrap boxed>
            <table className="min-w-[460px]">
              <thead>
                <tr>
                  <th>S/N</th>
                  <th>Option</th>
                  <th>Votes</th>
                  <th>Share</th>
                </tr>
              </thead>
              <tbody>
                {options.map((o, i) => {
                  const image = o.imageUrl || o.image;
                  return (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td>
                        <span className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {image && <img src={resolveUrl(image)} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-border object-cover" />}
                          {o.label}
                        </span>
                      </td>
                      <td>{count(o.votes)}</td>
                      <td className="w-[45%]"><ShareBar percent={percentOf(o.votes, total)} /></td>
                    </tr>
                  );
                })}
                {!options.length && <EmptyRow colSpan={4}>This poll has no options.</EmptyRow>}
              </tbody>
            </table>
          </TableWrap>
        </Panel>
      </div>
      {dialog === "edit" && <EditPollDialog kind="station" poll={target} onClose={() => setDialog(null)} />}
      {dialog === "close" && <ClosePollDialog kind="station" poll={target} onClose={() => setDialog(null)} />}
    </>
  );
}
