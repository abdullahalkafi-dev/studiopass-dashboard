"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { EditStationModal } from "@/components/modals/edit-station-modal";
import { NOTICE_BUTTON, Notice } from "@/components/shared/notice";
import { Avatar, StatusBadge, sv } from "@/components/shared/section-header";
import { channelTypeLabel } from "@/components/stations/station-list";
import { initialsOf } from "@/components/users/staff";
import { DetailRow } from "@/components/va/dialog";
import { PageHeading, PageTools } from "@/components/va/page-frame";
import { ButtonTabs, EmptyRow, IconAction, Panel, RowActions, StateBadge, TableWrap } from "@/components/va/pieces";
import { GhostAction, PrimaryAction } from "@/components/va/toolbar";
import { useGetStationChannelPollsQuery } from "@/features/channelPoll/channelPollApi";
import { useGetStationChallengesQuery } from "@/features/challenge/challengeApi";
import { useGetStationByIdQuery } from "@/features/station/stationApi";
import { useTimezone } from "@/hooks/use-timezone";
import { count, tableDate } from "@/utils/table-format";

type Tab = "overview" | "challenges" | "polls" | "messages";

interface Campaign {
  _id?: string;
  id?: string;
  title: string;
  type?: string;
  status?: string;
  participantCount?: number;
  categories?: unknown[];
  totalVotes?: number;
}

const titleCase = (s: string) => s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

function CampaignTable({ kind, rows, loading, failed }: { kind: "challenges" | "polls"; rows: Campaign[]; loading: boolean; failed: boolean }) {
  const isPolls = kind === "polls";
  return (
    <TableWrap>
      <table className="min-w-[640px]">
        <thead>
          <tr>
            <th>S/N</th>
            <th>Title</th>
            <th>{isPolls ? "Categories" : "Type"}</th>
            <th>{isPolls ? "Votes" : "Participants"}</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c, i) => (
            <tr key={c._id ?? c.id}>
              <td>{i + 1}</td>
              <td>{c.title}</td>
              <td>{isPolls ? count(c.categories?.length ?? 0) : titleCase(c.type || "quiz")}</td>
              <td>{count(isPolls ? (c.totalVotes ?? 0) : (c.participantCount ?? 0))}</td>
              <td><StatusBadge label={titleCase(c.status || "active")} variant={sv(titleCase(c.status || "active"))} /></td>
              <td><RowActions><IconAction kind="view" label={`View ${c.title}`} href={`/channels/${kind}/${c._id ?? c.id}`} /></RowActions></td>
            </tr>
          ))}
          {!rows.length && <EmptyRow colSpan={6}>{loading ? "Loading…" : failed ? "The list could not be loaded. Please try again." : `This channel has no ${kind} yet.`}</EmptyRow>}
        </tbody>
      </table>
    </TableWrap>
  );
}

function Challenges({ stationId }: { stationId: string }) {
  const { data, isLoading, isError } = useGetStationChallengesQuery({ stationId });
  return <CampaignTable kind="challenges" rows={data?.data ?? []} loading={isLoading} failed={isError} />;
}

function Polls({ stationId }: { stationId: string }) {
  const { data, isLoading, isError } = useGetStationChannelPollsQuery({ stationId });
  return <CampaignTable kind="polls" rows={(data?.data ?? []) as Campaign[]} loading={isLoading} failed={isError} />;
}

export default function ChannelDetailPage() {
  const stationId = String(useParams().id);
  const timezone = useTimezone();
  const { data, isLoading, error } = useGetStationByIdQuery(stationId);
  const [tab, setTab] = useState<Tab>("overview");
  const [editing, setEditing] = useState(false);
  const station = data?.data;

  if (isLoading) return <p className="py-11 text-center text-sm text-muted-foreground">Loading channel…</p>;
  if (error || !station) {
    return (
      <Notice title="Channel not found" message="It may have been removed, or you may not have access to it.">
        <Link href="/station-management/channels" className={NOTICE_BUTTON.quiet}>See all channels</Link>
      </Notice>
    );
  }

  const type = station.channelType as string | undefined;
  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Overview" },
    ...(type === "challenges" ? [{ id: "challenges" as const, label: "Challenges" }] : []),
    ...(type === "polls" ? [{ id: "polls" as const, label: "Polls" }] : []),
    { id: "messages", label: "Messages" },
  ];

  return (
    <>
      <PageHeading title={station.name} crumbs={[{ label: "Home", href: "/" }, { label: "Channels", href: "/station-management/channels" }, { label: station.name }]} />
      <PageTools>
        <GhostAction onClick={() => setEditing(true)}>Edit channel</GhostAction>
        {type === "challenges" && <PrimaryAction href={`/channels/challenges/create?stationId=${stationId}`}>Create challenge</PrimaryAction>}
        {type === "polls" && <PrimaryAction href={`/channels/polls/create?stationId=${stationId}`}>Create poll</PrimaryAction>}
      </PageTools>

      <ButtonTabs items={tabs} value={tab} onChange={setTab} />

      {tab === "overview" && (
        <Panel className="max-w-[760px]">
          <div className="mb-2 flex items-center gap-3.5">
            <Avatar src={station.logo} initials={initialsOf(station.name)} size="xl" />
            <div className="min-w-0">
              <p className="text-[17px] font-semibold [overflow-wrap:anywhere]">{station.name}</p>
              <p className="text-[13px] text-muted-foreground">{station.stationCode}</p>
            </div>
          </div>
          <DetailRow label="Channel type">{channelTypeLabel(type)}</DetailRow>
          <DetailRow label="Followers">{count(station.followersCount ?? 0)}</DetailRow>
          <DetailRow label="Status"><StateBadge on={station.isActive}>{station.isActive ? "Active" : "Inactive"}</StateBadge></DetailRow>
          <DetailRow label="Partner">{station.partner?.name || "—"}</DetailRow>
          <DetailRow label="Country">{station.country?.name || "—"}</DetailRow>
          <DetailRow label="Created date">{tableDate(station.createdAt, timezone)}</DetailRow>
          <DetailRow label="Last changed">{tableDate(station.updatedAt, timezone)}</DetailRow>
          {station.description && <p className="pt-3.5 text-sm leading-relaxed [overflow-wrap:anywhere]">{station.description}</p>}
        </Panel>
      )}
      {tab === "challenges" && <Challenges stationId={stationId} />}
      {tab === "polls" && <Polls stationId={stationId} />}
      {tab === "messages" && (
        <Notice title="Channel messages" message="Conversations with this channel's listeners are in the message inbox.">
          <Link href={`/messages?stationId=${stationId}`} className={NOTICE_BUTTON.main}>Open messages</Link>
        </Notice>
      )}
      {editing && <EditStationModal station={station} onClose={() => setEditing(false)} />}
    </>
  );
}
