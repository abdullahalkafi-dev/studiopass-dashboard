"use client";

import { useState } from "react";
import { DetailRow, VaDialog } from "@/components/va/dialog";
import { StateBadge } from "@/components/va/pieces";
import { ImageModal } from "@/components/shared/image-modal";
import { Avatar } from "@/components/shared/section-header";
import { CATEGORY_LABEL, initialsOf, ROLE_LABEL, type StaffMember } from "@/components/users/staff";
import { useTimezone } from "@/hooks/use-timezone";
import { resolveUrl } from "@/lib/utils";
import { tableDate } from "@/utils/table-format";

export function ViewUserDetailsModal({ user, onClose }: { user: StaffMember; onClose: () => void }) {
  const timezone = useTimezone();
  const [zoom, setZoom] = useState(false);
  const photo = resolveUrl(user.avatar);
  const name = user.fullName || "Unnamed account";

  return (
    <>
      <VaDialog title="User details" onClose={onClose}>
        <div className="flex items-center gap-3.5">
          {photo ? (
            <button type="button" onClick={() => setZoom(true)} aria-label="Open the picture" className="rounded-full">
              <Avatar src={user.avatar} initials={initialsOf(name)} size="xl" />
            </button>
          ) : (
            <Avatar initials={initialsOf(name)} size="xl" />
          )}
          <div className="min-w-0">
            <p className="text-[17px] font-semibold [overflow-wrap:anywhere]">{name}</p>
            <p className="text-[13px] text-muted-foreground">{user.username ? `@${user.username}` : ROLE_LABEL[user.role]}</p>
          </div>
        </div>
        <div>
          <DetailRow label="Account type">{ROLE_LABEL[user.role]}</DetailRow>
          {user.station && <DetailRow label="Station">{user.station.name} · {user.station.stationCode} · {CATEGORY_LABEL[user.station.category] ?? user.station.category}</DetailRow>}
          {user.partner && <DetailRow label="Partner">{user.partner.name}</DetailRow>}
          <DetailRow label="Email">{user.email || "—"}</DetailRow>
          <DetailRow label="Phone">{user.phone || "—"}</DetailRow>
          <DetailRow label={user.role === "customer_care" ? "Works in" : "Country"}>
            {user.role === "customer_care" && user.scopeType !== "country" ? "All countries" : (user.country?.name ?? "—")}
          </DetailRow>
          <DetailRow label="Status"><StateBadge on={user.isActive}>{user.isActive ? "Active" : "Inactive"}</StateBadge></DetailRow>
          <DetailRow label="Created date">{tableDate(user.createdAt, timezone)}</DetailRow>
        </div>
      </VaDialog>
      {zoom && <ImageModal src={photo ?? null} alt={name} onClose={() => setZoom(false)} />}
    </>
  );
}
