"use client";

import { useState } from "react";
import { Laptop, Monitor, Smartphone, Tablet } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/users/confirm-dialog";
import { serverMessage } from "@/components/users/staff";
import { VaDialog } from "@/components/va/dialog";
import { StateBadge, ToneBadge } from "@/components/va/pieces";
import { GhostAction } from "@/components/va/toolbar";
import {
  useGetUserSessionsQuery,
  useRevokeAllUserSessionsMutation,
  useRevokeSessionMutation,
  useToggleDeviceApprovalMutation,
  type DeviceSessionItem,
} from "@/features/device-session/deviceSessionApi";
import { useTimezone } from "@/hooks/use-timezone";
import { tableDate } from "@/utils/table-format";

function DeviceIcon({ os }: { os?: string }) {
  const name = (os || "").toLowerCase();
  const Icon = /ipad|tablet/.test(name) ? Tablet : /ios|android/.test(name) ? Smartphone : /mac|laptop/.test(name) ? Laptop : Monitor;
  return <Icon size={18} aria-hidden="true" />;
}

const deviceName = (s: DeviceSessionItem) => s.deviceName || `${s.os} (${s.browser})`;

/** Devices signed in to a studio account: approve one as a studio device, or sign it out from here. */
export function ManageStudioDevicesModal({ user, onClose }: { user: { id: string; name: string; stationName?: string }; onClose: () => void }) {
  const timezone = useTimezone();
  const { data, isLoading, isError } = useGetUserSessionsQuery(user.id, { refetchOnMountOrArgChange: true });
  const [signOut] = useRevokeSessionMutation();
  const [signOutAll] = useRevokeAllUserSessionsMutation();
  const [setApproval] = useToggleDeviceApprovalMutation();
  const [busy, setBusy] = useState<string | null>(null);
  const [asking, setAsking] = useState<DeviceSessionItem | "all" | null>(null);

  const sessions = data?.data ?? [];
  const active = sessions.filter((s) => s.status === "active");

  const toggle = async (s: DeviceSessionItem) => {
    const approve = !s.isApprovedStudioDevice;
    setBusy(s.sessionId);
    try {
      await setApproval({ sessionId: s.sessionId, isApproved: approve }).unwrap();
      toast.success(approve ? `${deviceName(s)} is now a studio device and stays signed in.` : `${deviceName(s)} is no longer a studio device.`);
    } catch (e) {
      toast.error(serverMessage(e, "The device could not be changed. Please try again."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <VaDialog
        title="Studio devices"
        onClose={onClose}
        note={`${user.name}${user.stationName ? ` · ${user.stationName}` : ""}. An approved studio device stays signed in during live shows. Other devices are signed out after 30 minutes without activity.`}
        footer={
          active.length > 0 && (
            <>
              <span className="text-sm text-muted-foreground">{active.length} signed in</span>
              <GhostAction className="text-danger-ink" onClick={() => setAsking("all")}>Sign out all devices</GhostAction>
            </>
          )
        }
      >
        {!sessions.length && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {isLoading ? "Loading devices…" : isError ? "The devices could not be loaded. Please try again." : "No device has signed in to this account yet."}
          </p>
        )}
        {sessions.map((s) => {
          const on = s.status === "active";
          return (
            <section key={s.sessionId || s._id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3.5">
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-tint text-link"><DeviceIcon os={s.os} /></span>
                <div className="min-w-0 space-y-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    <span className="[overflow-wrap:anywhere]">{deviceName(s)}</span>
                    <StateBadge on={on}>{on ? "Signed in" : "Signed out"}</StateBadge>
                    {on && s.isApprovedStudioDevice && <ToneBadge tone="info">Studio device</ToneBadge>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {[`${s.browser} on ${s.os}`, s.ipAddress, s.lastActiveAt && `last active ${tableDate(s.lastActiveAt, timezone)}`].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>
              {on && (
                <div className="flex flex-wrap gap-2">
                  <GhostAction onClick={() => toggle(s)} disabled={busy === s.sessionId}>{s.isApprovedStudioDevice ? "Remove approval" : "Approve for studio"}</GhostAction>
                  <GhostAction className="text-danger-ink" onClick={() => setAsking(s)}>Sign out</GhostAction>
                </div>
              )}
            </section>
          );
        })}
      </VaDialog>
      {asking && (
        <ConfirmDialog
          title={asking === "all" ? "Sign out all devices" : "Sign out device"}
          action="Sign out"
          done={asking === "all" ? "All devices were signed out." : "The device was signed out."}
          run={() => (asking === "all" ? signOutAll(user.id) : signOut(asking.sessionId)).unwrap()}
          onClose={() => setAsking(null)}
        >
          <p>
            {asking === "all"
              ? `Sign ${user.name} out of ${active.length === 1 ? "1 device" : `${active.length} devices`}?`
              : `Sign ${user.name} out of ${deviceName(asking)}?`}
          </p>
          <p className="text-muted-foreground">This happens straight away, also during a live show.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
