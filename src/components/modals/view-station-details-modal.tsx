"use client";

import { useState } from "react";
import { DetailRow, VaDialog } from "@/components/va/dialog";
import { StateBadge } from "@/components/va/pieces";
import { ImageModal } from "@/components/shared/image-modal";
import { Avatar } from "@/components/shared/section-header";
import { CATEGORY_LABEL, initialsOf } from "@/components/users/staff";
import { useTimezone } from "@/hooks/use-timezone";
import { resolveUrl } from "@/lib/utils";
import { tableDate } from "@/utils/table-format";
import type { StationEdit } from "./edit-station-modal";

export interface StationDetails extends StationEdit {
  partnerName?: string | null;
  countryName?: string | null;
  isActive?: boolean;
  createdAt?: string;
  adminUser?: (NonNullable<StationEdit["adminUser"]> & { username?: string | null; isActive?: boolean; createdAt?: string }) | null;
}

export function ViewStationDetailsModal({ station, onClose }: { station: StationDetails; onClose: () => void }) {
  const timezone = useTimezone();
  const [zoom, setZoom] = useState<string | null>(null);
  const logo = resolveUrl(station.logo);
  const cover = resolveUrl(station.coverImage);
  const admin = station.adminUser;
  const noun = station.category === "channel" ? "Channel" : "Station";
  const website = station.website && /^https?:\/\//i.test(station.website) ? station.website : null;

  return (
    <>
      <VaDialog title={`${noun} details`} onClose={onClose}>
        {cover && (
          <button type="button" onClick={() => setZoom(cover)} aria-label="Open the cover photo" className="block w-full overflow-hidden rounded-lg border border-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cover} alt="" className="max-h-[190px] w-full object-cover" />
          </button>
        )}
        <div className="flex items-center gap-3.5">
          {logo ? (
            <button type="button" onClick={() => setZoom(logo)} aria-label="Open the logo" className="rounded-full">
              <Avatar src={station.logo} initials={initialsOf(station.name)} size="xl" />
            </button>
          ) : (
            <Avatar initials={initialsOf(station.name)} size="xl" />
          )}
          <div className="min-w-0">
            <p className="text-[17px] font-semibold [overflow-wrap:anywhere]">{station.name}</p>
            <p className="text-[13px] text-muted-foreground">
              {[station.stationCode, station.category && (CATEGORY_LABEL[station.category] ?? station.category)].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
        {station.description && <p className="text-sm leading-relaxed [overflow-wrap:anywhere]">{station.description}</p>}
        <div>
          <DetailRow label="Partner">{station.partnerName || "—"}</DetailRow>
          <DetailRow label="Country">{station.countryName || "—"}</DetailRow>
          <DetailRow label="Website">
            {website ? <a href={website} target="_blank" rel="noopener noreferrer" className="text-link hover:underline">{website}</a> : station.website || "—"}
          </DetailRow>
          {station.isActive !== undefined && (
            <DetailRow label="Status"><StateBadge on={station.isActive}>{station.isActive ? "Active" : "Inactive"}</StateBadge></DetailRow>
          )}
          {station.createdAt && <DetailRow label="Created date">{tableDate(station.createdAt, timezone)}</DetailRow>}
        </div>
        <section>
          <h3 className="text-sm font-semibold">{noun} admin</h3>
          {admin ? (
            <>
              <DetailRow label="Name">{admin.fullName || "—"}</DetailRow>
              {admin.username && <DetailRow label="Username">{admin.username}</DetailRow>}
              <DetailRow label="Email">{admin.email || "—"}</DetailRow>
              <DetailRow label="Phone">{admin.phone || "—"}</DetailRow>
              {admin.isActive !== undefined && (
                <DetailRow label="Status"><StateBadge on={admin.isActive}>{admin.isActive ? "Active" : "Inactive"}</StateBadge></DetailRow>
              )}
              {admin.createdAt && <DetailRow label="Joined">{tableDate(admin.createdAt, timezone)}</DetailRow>}
            </>
          ) : (
            <p className="py-3 text-sm text-muted-foreground">This {noun.toLowerCase()} has no admin account.</p>
          )}
        </section>
      </VaDialog>
      {zoom && <ImageModal src={zoom} alt={station.name} onClose={() => setZoom(null)} />}
    </>
  );
}
