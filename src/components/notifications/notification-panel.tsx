"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, Check, CheckCheck, Info, Megaphone, MessageSquare, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  useDeleteNotificationMutation,
  useGetNotificationsQuery,
  useGetUnreadCountQuery,
  useMarkAllAsReadMutation,
  useMarkAsReadMutation,
} from "@/features/notification/notificationApi";
import { cn } from "@/lib/utils";

const TYPE_ICON: Record<string, typeof Bell> = { reply: MessageSquare, announcement: Megaphone, system: Info };
const TYPE_COLOR: Record<string, string> = {
  reply: "text-[#1c70d0] dark:text-[#8dc5ff]",
  announcement: "text-[#7753c1] dark:text-[#c3a9ff]",
  system: "text-[#b86800] dark:text-[#ffc566]",
};
const PER_PAGE = 15;
/** The most the server returns in one answer */
const MAX_ROWS = 100;
const ROW_BUTTON = "grid h-[33px] w-[33px] place-items-center rounded-lg border border-border hover:bg-tint";

function timeAgo(date: string) {
  const minutes = Math.floor((Date.now() - new Date(date).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export default function NotificationPanel() {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const { data: unreadData } = useGetUnreadCountQuery();
  const unread = unreadData?.data?.count ?? 0;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!panelRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        title="Notifications"
        aria-expanded={open}
        className="relative grid h-11 w-11 place-items-center rounded-[9px] border border-border hover:bg-[#3085ed1a] min-[851px]:h-[38px] min-[851px]:w-[38px]"
      >
        <Bell size={19} />
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#c23350] px-1 text-[11px] font-semibold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && <NotificationList unread={unread} />}
    </div>
  );
}

function NotificationList({ unread }: { unread: number }) {
  const [limit, setLimit] = useState(PER_PAGE);
  const { data, isLoading, isError, isFetching, refetch } = useGetNotificationsQuery({ page: 1, limit });
  const [markRead] = useMarkAsReadMutation();
  const [markAllRead, { isLoading: markingAll }] = useMarkAllAsReadMutation();
  const [remove] = useDeleteNotificationMutation();
  const rows = data?.data ?? [];
  const more = (data?.meta?.total ?? 0) > rows.length && limit < MAX_ROWS;

  const run = (request: { unwrap: () => Promise<unknown> }) => {
    request.unwrap().catch(() => toast.error("That didn't work. Please try again."));
  };

  return (
    <section
      aria-label="Notifications"
      className="absolute right-0 top-[calc(100%+8px)] z-[71] flex max-h-[min(480px,80dvh)] w-[360px] flex-col rounded-xl border border-border bg-popover text-popover-foreground shadow-[0_10px_40px_#08183330] max-[600px]:fixed max-[600px]:inset-x-3 max-[600px]:top-[70px] max-[600px]:w-auto"
    >
      <div className="flex min-h-[52px] items-center justify-between gap-3 border-b border-border px-4 py-2">
        <h2 className="text-[15px] font-semibold">Notifications</h2>
        {unread > 0 && (
          <button type="button" onClick={() => run(markAllRead(undefined))} disabled={markingAll} className="inline-flex h-[33px] items-center gap-1.5 rounded-lg px-2 text-[13px] text-link hover:bg-tint disabled:opacity-45">
            <CheckCheck size={17} />
            Mark all read
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {!rows.length && (
          <p className="px-4 py-9 text-center text-[13px] text-muted-foreground">
            {isLoading ? "Loading notifications…" : isError ? (
              <>Notifications could not be loaded. <button type="button" onClick={refetch} className="text-link hover:underline">Try again</button></>
            ) : "No notifications yet."}
          </p>
        )}
        {rows.map((n) => {
          const Icon = TYPE_ICON[n.type] ?? Info;
          return (
            <div key={n._id} className={cn("flex items-start gap-3 border-b border-border px-4 py-3 last:border-0", !n.isRead && "bg-tint")}>
              <Icon size={17} className={cn("mt-0.5 shrink-0", TYPE_COLOR[n.type] ?? "text-muted-foreground")} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className={cn("text-[13px] [overflow-wrap:anywhere]", !n.isRead && "font-semibold")}>
                  {n.title}
                  {!n.isRead && <span className="sr-only"> (unread)</span>}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.body}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{timeAgo(n.createdAt)}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                {!n.isRead && (
                  <button type="button" onClick={() => run(markRead(n._id))} aria-label={`Mark "${n.title}" as read`} title="Mark as read" className={cn(ROW_BUTTON, "text-[#1e3556] dark:text-[#84cfff]")}>
                    <Check size={17} />
                  </button>
                )}
                <button type="button" onClick={() => run(remove(n._id))} aria-label={`Delete "${n.title}"`} title="Delete" className={cn(ROW_BUTTON, "text-danger-ink")}>
                  <Trash2 size={17} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {more && (
        <button type="button" onClick={() => setLimit((l) => Math.min(MAX_ROWS, l + PER_PAGE))} disabled={isFetching} className="h-11 shrink-0 border-t border-border text-[13px] text-link hover:bg-tint disabled:opacity-45">
          {isFetching ? "Loading…" : "Show more"}
        </button>
      )}
    </section>
  );
}
