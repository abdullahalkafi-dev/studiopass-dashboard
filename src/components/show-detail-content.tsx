"use client";

import { useState } from "react";
import Link from "next/link";
import { NOTICE_BUTTON, Notice } from "@/components/shared/notice";
import { EditShowDialog } from "@/components/shows/show-form";
import { ToggleShowDialog, type AirState } from "@/components/shows/show-state";
import { CATEGORY_LABEL } from "@/components/users/staff";
import { DetailRow } from "@/components/va/dialog";
import { PageHeading, PageTools } from "@/components/va/page-frame";
import { AirBadge, DayPills, Panel } from "@/components/va/pieces";
import { GhostAction, PrimaryAction } from "@/components/va/toolbar";
import { useRole } from "@/contexts/role-context";
import { useGetShowByIdQuery, type ShowResponse } from "@/features/show/showApi";
import { useTimezone } from "@/hooks/use-timezone";
import { tableDate } from "@/utils/table-format";
import { Pencil } from "lucide-react";

const STATE: Record<ShowResponse["status"], AirState> = { Active: "On air", Scheduled: "Active", Inactive: "Disabled" };

export default function ShowDetailContent({ id }: { id: string }) {
  const role = useRole();
  const canEdit = role === "super_admin" || role === "partner_admin" || role === "station_admin";
  const timezone = useTimezone();
  const { data, isLoading, error } = useGetShowByIdQuery(id);
  const [open, setOpen] = useState<"edit" | "toggle" | null>(null);
  const show = data?.data as ShowResponse | undefined;

  if (isLoading) return <p className="py-11 text-center text-sm text-muted-foreground">Loading show…</p>;
  if (error || !show) {
    return (
      <Notice title="Show not found" message="It may have been removed, or you may not have access to it.">
        <Link href="/station-management/shows" className={NOTICE_BUTTON.quiet}>See all shows</Link>
      </Notice>
    );
  }

  return (
    <>
      <PageHeading title={show.name} crumbs={[{ label: "Station Management" }, { label: "Shows", href: "/station-management/shows" }, { label: show.name }]} />
      {canEdit && (
        <PageTools>
          <GhostAction onClick={() => setOpen("toggle")}>{show.status === "Inactive" ? "Enable show" : "Disable show"}</GhostAction>
          <PrimaryAction icon={<Pencil size={16} />} onClick={() => setOpen("edit")}>Edit show</PrimaryAction>
        </PageTools>
      )}
      <Panel className="max-w-[760px]">
        {show.description && <p className="mb-2 text-sm leading-relaxed [overflow-wrap:anywhere]">{show.description}</p>}
        <DetailRow label="Station">{[show.station?.name, CATEGORY_LABEL[show.station?.category ?? ""]].filter(Boolean).join(" · ") || "—"}</DetailRow>
        <DetailRow label="Presenter">{show.presenter?.fullName || "No presenter"}</DetailRow>
        <DetailRow label="Days"><DayPills days={show.days} /></DetailRow>
        <DetailRow label="Time">{show.startTime} to {show.endTime}</DetailRow>
        <DetailRow label="Status"><AirBadge state={STATE[show.status] ?? "Active"} /></DetailRow>
        <DetailRow label="Created date">{tableDate(show.createdAt, timezone)}</DetailRow>
      </Panel>
      {open === "edit" && <EditShowDialog show={show} onClose={() => setOpen(null)} />}
      {open === "toggle" && <ToggleShowDialog show={show} onClose={() => setOpen(null)} />}
    </>
  );
}
