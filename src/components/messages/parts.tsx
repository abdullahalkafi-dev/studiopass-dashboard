"use client";

import { CircleDashed, FileText, Image as ImageIcon, Mic, Smile, Video, type LucideIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ToneBadge, type Tone } from "@/components/va/pieces";
import { cn, resolveUrl } from "@/lib/utils";
import { tableDate, tableDay } from "@/utils/table-format";

export interface ChatMessage {
  id?: string;
  _id?: string;
  stationId?: string | { _id?: string; name?: string };
  showName?: string | null;
  senderType?: "user" | "station";
  senderName?: string | null;
  userAvatar?: string | null;
  content?: string | null;
  imageUrl?: string | null;
  videoUrl?: string | null;
  audioUrl?: string | null;
  stickerUrl?: string | null;
  audioDuration?: number | null;
  waveform?: number[] | null;
  mediaType?: string | null;
  msisdn?: string | null;
  operator?: string | null;
  status?: string;
  isEdited?: boolean;
  deletedForEveryone?: boolean;
  /** The station status this message answers, as it was when the message was sent */
  replyToStatus?: { statusId?: string; text?: string; thumbnail?: string | null; mediaType?: string } | null;
  createdAt?: string;
}

export interface ChatThread {
  msisdn: string;
  threadId?: string | null;
  listenerName?: string | null;
  listenerAvatar?: string | null;
  lastMessage?: string | null;
  lastTime?: string;
  unrepliedCount?: number;
  count?: number;
  showName?: string | null;
  stationName?: string | null;
}

/** Two listeners can share one masked number, so the server's thread id names the conversation. */
export const threadKey = (t: Pick<ChatThread, "threadId" | "msisdn">): string => t.threadId || t.msisdn;

/** What the thread and reply requests need to find a conversation. */
export const threadRef = (t: Pick<ChatThread, "threadId" | "msisdn">) => (t.threadId ? { threadId: t.threadId } : { msisdn: t.msisdn });

export const messageId = (m: ChatMessage): string | undefined => m.id ?? m._id;

const looksLikePhone = (s: string) => /^\+?[\d*\s]{7,}$/.test(s);

/** A listener without a profile name comes back with the phone number in the name field. */
export const realName = (name?: string | null): string => (name && !looksLikePhone(name) ? name : "");

export const listenerLabel = (t: Pick<ChatThread, "listenerName" | "msisdn">): string => realName(t.listenerName) || t.msisdn || "Listener";

/** Older rows carry a picture symbol in front of "Photo" and "Voice note" */
export const previewText = (text?: string | null): string => (text ?? "").replace(/^(🎤|📷)\s*/u, "").trim();

const MEDIA: [keyof ChatMessage, string, LucideIcon][] = [
  ["imageUrl", "Photo", ImageIcon],
  ["videoUrl", "Video", Video],
  ["audioUrl", "Voice note", Mic],
  ["stickerUrl", "Sticker", Smile],
];

/** One line for tables: the media kind, if any, then the text. `quoted` means the answered status is already shown above. */
export function MessageLine({ msg, className, quoted }: { msg: ChatMessage; className?: string; quoted?: boolean }) {
  if (msg.deletedForEveryone) return <span className="text-muted-foreground">Message deleted</span>;
  const [, label, Icon] = MEDIA.find(([key]) => msg[key]) ?? ["", "", FileText];
  return (
    <span className={cn("line-clamp-2 [overflow-wrap:anywhere]", className)}>
      {msg.replyToStatus && !quoted && (
        <span className="mr-1.5 inline-flex items-center gap-1 text-link" title={msg.replyToStatus.text || undefined}>
          <CircleDashed size={13} aria-hidden="true" />
          Reply to status
        </span>
      )}
      {label && (
        <span className="mr-1.5 inline-flex items-center gap-1 text-muted-foreground">
          <Icon size={14} aria-hidden="true" />
          {label}
        </span>
      )}
      {msg.content || (label ? "" : "—")}
    </span>
  );
}

export function ListenerAvatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  const initials = realName(name)
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <Avatar className={cn("h-[35px] w-[35px]", className)}>
      {src && <AvatarImage src={resolveUrl(src)} alt="" />}
      <AvatarFallback className="bg-tint text-xs font-semibold text-link">{initials || "#"}</AvatarFallback>
    </Avatar>
  );
}

const STATUS: Record<string, { label: string; tone: Tone }> = {
  delivered: { label: "Delivered", tone: "ok" },
  pending: { label: "Pending", tone: "wait" },
  approved: { label: "Approved", tone: "info" },
  rejected: { label: "Rejected", tone: "bad" },
  sent_to_output: { label: "Sent to TV", tone: "ok" },
};
export const STATUS_OPTIONS = Object.entries(STATUS).map(([value, { label }]) => ({ value, label }));

export function MessageStatus({ status }: { status?: string }) {
  const known = STATUS[status ?? ""];
  return <ToneBadge tone={known?.tone ?? "off"}>{known?.label ?? status ?? "—"}</ToneBadge>;
}

/** "18:30" in the station's time zone */
export const clock = (iso?: string | null, timezone?: string): string => (iso ? (tableDate(iso, timezone).split(" ")[1] ?? "") : "");

/** "18:30" for today, "23-Dec" for any other day */
export const shortWhen = (iso?: string | null, timezone?: string): string => {
  if (!iso) return "";
  const day = tableDay(iso, timezone);
  return day === tableDay(new Date(), timezone) ? clock(iso, timezone) : day.slice(0, 6);
};

/** Message from a failed request, or the given text */
export const errorText = (err: unknown, fallback: string): string => {
  const data = (err as { data?: { message?: unknown } } | undefined)?.data;
  return typeof data?.message === "string" ? data.message : fallback;
};

const STATUS_KIND: Record<string, string> = { image: "Photo status", video: "Video status", sticker: "Sticker status" };

/** Shows which station status a listener answered. */
export function StatusReplyTag({ msg }: { msg: ChatMessage }) {
  const status = msg.replyToStatus;
  if (!status || msg.deletedForEveryone) return null;
  return (
    <span className="mb-2 flex items-center gap-2 rounded-lg border-l-[3px] border-link bg-tint px-2.5 py-1.5 text-xs">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {status.thumbnail && <img src={resolveUrl(status.thumbnail)} alt="" className="h-9 w-9 shrink-0 rounded object-cover" />}
      <span className="min-w-0">
        <span className="flex items-center gap-1 font-semibold text-link">
          <CircleDashed size={13} aria-hidden="true" />
          Reply to status
        </span>
        <span className="line-clamp-2 opacity-80">{status.text || STATUS_KIND[status.mediaType ?? ""] || "Text status"}</span>
      </span>
    </span>
  );
}
