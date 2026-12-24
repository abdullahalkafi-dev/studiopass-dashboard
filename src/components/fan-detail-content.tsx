"use client";

import { MessageSquare, Phone, Star } from "lucide-react";
import { Avatar } from "@/components/shared/section-header";
import { PageHeading } from "@/components/va/page-frame";
import { DetailRow } from "@/components/va/dialog";
import { Panel, StateBadge } from "@/components/va/pieces";
import { initialsOf } from "@/components/crm-content";
import { useGetTopFanByIdQuery } from "@/features/user/userApi";
import { useTimezone } from "@/hooks/use-timezone";
import { count, tableDate, tableDay } from "@/utils/table-format";

const ACTIVITY_ICONS = { message: MessageSquare, poll: Star, call: Phone };

export default function FanDetailContent({ id }: { id: string }) {
  const timezone = useTimezone();
  const { data, isLoading, isError } = useGetTopFanByIdQuery(id, { skip: !id });
  const fan = data?.data;

  if (isLoading || isError || !fan) {
    return <p className="py-11 text-center text-sm text-muted-foreground">{isLoading ? "Loading fan…" : "Fan not found."}</p>;
  }

  const name: string = fan.name || "Anonymous fan";
  const rank = Number(fan.rank) || 0;
  const activity: { action: string; time: string; icon: keyof typeof ACTIVITY_ICONS }[] = fan.recentActivity ?? [];

  return (
    <>
      <PageHeading title="Fan details" crumbs={[{ label: "Home", href: "/" }, { label: "Top Fans", href: "/top-fans" }, { label: name }]} />

      <Panel className="mb-[18px]">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar initials={initialsOf(fan.name)} size="lg" />
          <div className="min-w-0">
            <h2 className="text-xl font-semibold leading-[30px] tracking-[-0.25px] [overflow-wrap:anywhere]">{name}</h2>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span>{fan.phone || "No phone"}</span>
              <StateBadge on={fan.status !== "Inactive"}>{fan.status || "Active"}</StateBadge>
            </p>
          </div>
        </div>
      </Panel>

      <div className="grid items-start gap-[18px] lg:grid-cols-2">
        <Panel title="Engagement">
          <DetailRow label="Current rank">{rank > 0 ? `#${rank}` : "—"}</DetailRow>
          <DetailRow label="Total messages">{count(fan.messages ?? 0)}</DetailRow>
          <DetailRow label="Total calls">{count(fan.calls ?? 0)}</DetailRow>
          <DetailRow label="Poll participations">{count(fan.polls ?? 0)}</DetailRow>
          <DetailRow label="Favourite show">{fan.favouriteShow || "—"}</DetailRow>
          <DetailRow label="Joined">{tableDay(fan.joinedDate, timezone)}</DetailRow>
          <DetailRow label="Last active">{tableDate(fan.lastActive, timezone)}</DetailRow>
        </Panel>

        <Panel title="Recent activity">
          {activity.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No recent activity for this station.</p>
          ) : (
            <ul>
              {activity.map((a, i) => {
                const Icon = ACTIVITY_ICONS[a.icon] ?? MessageSquare;
                return (
                  <li key={i} className="flex items-start gap-3 border-b border-border py-3.5 text-sm">
                    <Icon size={17} className="mt-0.5 shrink-0 text-link" aria-hidden="true" />
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{a.action}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{a.time ? tableDate(a.time, timezone) : ""}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
