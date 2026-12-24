"use client";

import { useEffect, useRef, useState } from "react";
import { ImageIcon, X } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/shared/section-header";
import { DetailRow, DialogCancel, DialogConfirm, Field, RequiredNote, TextArea, TextInput, VaDialog } from "@/components/va/dialog";
import { IconAction, ToneBadge, type Tone } from "@/components/va/pieces";
import { GhostAction } from "@/components/va/toolbar";
import {
  useCloseTicketMutation,
  useGetConversationMessagesQuery,
  useRevealListenerPhoneMutation,
  useSendSupportMessageMutation,
} from "@/features/support/supportApi";
import { useSocket } from "@/hooks/use-socket";
import { useTimezone } from "@/hooks/use-timezone";
import { useAppSelector } from "@/store/hooks";
import { cn, resolveUrl } from "@/lib/utils";
import { tableDate } from "@/utils/table-format";

export interface Listener {
  _id: string;
  fullName?: string;
  avatar?: string;
  phone?: string;
  email?: string;
  countryName?: string;
}

export interface Ticket {
  _id: string;
  ticketId: string;
  status: "OPEN" | "ASSIGNED" | "CLOSED";
  userId?: Listener | null;
  countryId?: { name?: string } | null;
  assignedAgentId?: string | { _id?: string } | null;
  lastMessage?: string;
  updatedAt?: string;
}

interface SupportMessage {
  _id: string;
  senderRole: string;
  senderName?: string;
  message?: string;
  attachments?: string[];
  createdAt?: string;
}

export const listenerName = (t: Ticket) => t.userId?.fullName || "App listener";

export const TICKET_STATUS: Record<Ticket["status"], { label: string; tone: Tone }> = {
  OPEN: { label: "Unassigned", tone: "info" },
  ASSIGNED: { label: "Assigned", tone: "wait" },
  CLOSED: { label: "Closed", tone: "ok" },
};

const AGENT_ROLES = new Set(["customer_care", "super_admin", "partner_admin"]);

const errorText = (err: unknown, fallback: string) => (err as { data?: { message?: string } })?.data?.message || fallback;

function RevealDialog({ ticketId, onShown, onClose }: { ticketId: string; onShown: (phone: string) => void; onClose: () => void }) {
  const [reveal, state] = useRevealListenerPhoneMutation();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState("");
  const length = reason.trim().length;
  const reasonError = tried && (length < 10 || length > 300) ? "Write a reason of 10 to 300 characters." : "";

  const submit = async () => {
    setTried(true);
    setFailure("");
    if (length < 10 || length > 300) return;
    try {
      const res = await reveal({ id: ticketId, reason: reason.trim() }).unwrap();
      // Drop the answer from the store: the number only lives in the open ticket
      state.reset();
      onShown(res.data.phone);
    } catch (err) {
      setFailure(errorText(err, "The number could not be shown. Please try again."));
    }
  };

  return (
    <VaDialog
      title="Show full number"
      size="sm"
      onClose={onClose}
      note="Your name and reason are recorded each time you see a full number."
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      footer={
        <>
          <DialogCancel onClick={onClose} disabled={state.isLoading} />
          <DialogConfirm type="submit" loading={state.isLoading}>Show number</DialogConfirm>
        </>
      }
    >
      <RequiredNote />
      <Field label="Reason" required hint="10 to 300 characters." error={reasonError || undefined}>
        <TextArea data-autofocus rows={3} maxLength={300} value={reason} aria-invalid={!!reasonError} onChange={(e) => setReason(e.target.value)} />
      </Field>
      {failure && <p role="alert" className="text-sm text-danger-ink">{failure}</p>}
    </VaDialog>
  );
}

/** One support ticket: the conversation, the reply box and the ticket's actions. */
export function TicketDialog({
  ticket,
  onClaim,
  claiming,
  onProfile,
  onClose,
}: {
  ticket: Ticket;
  onClaim: (id: string) => void;
  claiming: boolean;
  onProfile: (listener: Listener) => void;
  onClose: () => void;
}) {
  const user = useAppSelector((s) => s.auth.user) as { id?: string; _id?: string; role?: string; avatar?: string } | null;
  const timezone = useTimezone();
  const { joinSupportConversation, leaveSupportConversation } = useSocket();
  const { data, isLoading, error } = useGetConversationMessagesQuery(ticket._id, { refetchOnMountOrArgChange: true });
  const [sendMessage, { isLoading: sending }] = useSendSupportMessageMutation();
  const [closeTicket, { isLoading: closing }] = useCloseTicketMutation();

  const conversation: Ticket = data?.data?.conversation ?? ticket;
  const messages: SupportMessage[] = data?.data?.messages ?? [];
  const listener = conversation.userId;
  const status = TICKET_STATUS[conversation.status] ?? TICKET_STATUS.OPEN;
  const closed = conversation.status === "CLOSED";

  const [text, setText] = useState("");
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [asking, setAsking] = useState(false);
  const [fullNumber, setFullNumber] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);

  // Only the customer care agent who holds the open ticket may ask for the full number
  const agentId = typeof conversation.assignedAgentId === "object" ? conversation.assignedAgentId?._id : conversation.assignedAgentId;
  const canReveal = user?.role === "customer_care" && conversation.status === "ASSIGNED" && !!agentId && agentId === (user.id ?? user._id) && !!listener?.phone;
  const shownNumber = canReveal && fullNumber ? fullNumber : listener?.phone;

  useEffect(() => {
    joinSupportConversation(ticket._id);
    return () => leaveSupportConversation(ticket._id);
  }, [ticket._id, joinSupportConversation, leaveSupportConversation]);

  const toNewest = () => {
    const el = threadRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  };
  useEffect(toNewest, [messages.length]);

  useEffect(() => {
    const url = image?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [image]);

  const removeImage = () => {
    setImage(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const send = async () => {
    if (sending || (!text.trim() && !image)) return;
    const sent = { text, image };
    try {
      await sendMessage({ id: ticket._id, message: text.trim() || undefined, file: image?.file }).unwrap();
      // Only clear what was sent: the agent may already be writing the next reply
      setText((now) => (now === sent.text ? "" : now));
      setImage((now) => (now === sent.image ? null : now));
      if (fileRef.current) fileRef.current.value = "";
    } catch (err) {
      toast.error(errorText(err, "The reply was not sent. Please try again."));
    }
  };

  const close = async () => {
    try {
      await closeTicket(ticket._id).unwrap();
      toast.success("Ticket closed.");
    } catch (err) {
      toast.error(errorText(err, "The ticket was not closed. Please try again."));
    }
    setConfirmClose(false);
  };

  return (
    <>
      <VaDialog
        title={listenerName(conversation)}
        onClose={onClose}
        onSubmit={
          closed
            ? undefined
            : (e) => {
                e.preventDefault();
                send();
              }
        }
        footer={
          <>
            <DialogCancel onClick={onClose} />
            {!closed && (
              <div className="flex flex-wrap items-center justify-end gap-2.5">
                {conversation.status === "OPEN" && (
                  <GhostAction onClick={() => onClaim(ticket._id)} disabled={claiming}>Take ticket</GhostAction>
                )}
                {conversation.status === "ASSIGNED" && (
                  <GhostAction onClick={() => setConfirmClose(true)} disabled={closing}>Close ticket</GhostAction>
                )}
                <DialogConfirm type="submit" loading={sending} disabled={!text.trim() && !image}>Send reply</DialogConfirm>
              </div>
            )}
          </>
        }
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span>
                {conversation.ticketId} · {conversation.countryId?.name || "No country"}
              </span>
              <ToneBadge tone={status.tone}>{status.label}</ToneBadge>
            </p>
            {listener && (
              <GhostAction onClick={() => onProfile({ ...listener, countryName: conversation.countryId?.name })}>View profile</GhostAction>
            )}
          </div>
          <DetailRow label="Phone number">
            <span className="inline-flex flex-wrap items-center justify-end gap-2.5">
              <span data-testid="listener-phone">{shownNumber || "—"}</span>
              {canReveal && !fullNumber && <GhostAction onClick={() => setAsking(true)}>Show full number</GhostAction>}
            </span>
          </DetailRow>
        </div>

        {error && <p role="alert" className="text-sm text-danger-ink">{errorText(error, "The conversation could not be loaded.")}</p>}

        <div ref={threadRef} tabIndex={0} aria-label="Conversation" className="h-[min(320px,36dvh)] space-y-3 overflow-y-auto rounded-[10px] bg-tint p-[15px]">
          {isLoading && <p className="text-center text-sm text-muted-foreground">Loading messages…</p>}
          {!isLoading && !messages.length && !error && <p className="text-center text-sm text-muted-foreground">No messages yet.</p>}
          {messages.map((m) => {
            const mine = AGENT_ROLES.has(m.senderRole);
            return (
              <div key={m._id} className={cn("flex gap-2.5", mine && "flex-row-reverse")}>
                <Avatar src={mine ? user?.avatar : listener?.avatar} initials={(m.senderName || (mine ? "A" : "L"))[0]} size="sm" />
                <div className={cn("flex min-w-0 max-w-[80%] flex-col", mine ? "items-end" : "items-start")}>
                  <p className="mb-1 text-[11px] text-muted-foreground">
                    {m.senderName || (mine ? "Support agent" : "Listener")} · {tableDate(m.createdAt, timezone)}
                  </p>
                  <div className={cn("rounded-[10px] p-3 text-sm [overflow-wrap:anywhere]", mine ? "bg-[#1f416b] text-white" : "bg-card")}>
                    {m.message && <p className="whitespace-pre-wrap">{m.message}</p>}
                    {m.attachments?.map((src) => (
                      <a key={src} href={resolveUrl(src)} target="_blank" rel="noreferrer" className="mt-2 block">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={resolveUrl(src)} alt="Attachment" onLoad={toNewest} className="max-h-48 max-w-full rounded-lg border border-border object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {closed ? (
          <p className="text-sm text-muted-foreground">This ticket is closed. A new message from the listener opens a new ticket.</p>
        ) : (
          <div className="space-y-2.5">
            {image && (
              <div className="relative inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.url} alt="Attachment preview" className="h-20 w-20 rounded-lg border border-border object-cover" />
                <button type="button" onClick={removeImage} aria-label="Remove attachment" className="absolute -right-3 -top-3 grid h-[33px] w-[33px] place-items-center rounded-full bg-black/70 text-white">
                  <X size={15} />
                </button>
              </div>
            )}
            <div className="flex items-end gap-2.5">
              <Field label="Reply" className="flex-1">
                <TextInput value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your reply" />
              </Field>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setImage({ file, url: URL.createObjectURL(file) });
                }}
              />
              <span className="pb-1.5">
                <IconAction label="Attach image" icon={<ImageIcon size={17} />} onClick={() => fileRef.current?.click()} />
              </span>
            </div>
          </div>
        )}
      </VaDialog>

      {asking && canReveal && (
        <RevealDialog
          ticketId={ticket._id}
          onClose={() => setAsking(false)}
          onShown={(phone) => {
            setFullNumber(phone);
            setAsking(false);
          }}
        />
      )}
      {confirmClose && (
        <VaDialog
          title="Close this ticket?"
          size="sm"
          onClose={() => setConfirmClose(false)}
          footer={
            <>
              <DialogCancel onClick={() => setConfirmClose(false)} />
              <DialogConfirm tone="danger" loading={closing} onClick={close}>Close ticket</DialogConfirm>
            </>
          }
        >
          <p className="text-sm">No more replies can be sent on {conversation.ticketId}. A new message from the listener opens a new ticket.</p>
        </VaDialog>
      )}
    </>
  );
}
