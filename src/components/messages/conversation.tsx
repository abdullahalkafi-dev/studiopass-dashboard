"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { ChatMessageMedia } from "@/components/shared/chat-message-media";
import { ImageLightboxModal } from "@/components/modals/image-lightbox-modal";
import { CONTROL } from "@/components/va/dialog";
import { useGetThreadQuery } from "@/features/message/messageApi";
import { cn, resolveUrl } from "@/lib/utils";
import { tableDay } from "@/utils/table-format";
import { clock, messageId, realName, StatusReplyTag, threadRef, type ChatMessage, type ChatThread } from "./parts";

const PAGE_SIZE = 50;

interface ThreadPage {
  messages: ChatMessage[];
  total: number;
}

// The thread request answers { messages, meta } today and a plain list on older servers
const readPage = (res: unknown): ThreadPage => {
  const data = (res as { data?: ChatMessage[] | { messages?: ChatMessage[]; meta?: { total?: number } } } | undefined)?.data;
  if (Array.isArray(data)) return { messages: data, total: data.length };
  return { messages: data?.messages ?? [], total: data?.meta?.total ?? data?.messages?.length ?? 0 };
};

function Bubble({ msg, timezone, onImage }: { msg: ChatMessage; timezone: string; onImage: (url: string) => void }) {
  const mine = msg.senderType === "station";
  const deleted = msg.deletedForEveryone;
  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div className={cn("min-w-0 max-w-[80%] rounded-[10px] p-3 text-sm [overflow-wrap:anywhere]", mine ? "bg-[#1f416b] text-white" : "bg-card text-foreground")}>
        {deleted ? (
          <p className="italic opacity-80">This message was deleted.</p>
        ) : (
          <>
            <StatusReplyTag msg={msg} />
            <ChatMessageMedia msg={msg} onImageClick={onImage} />
            {msg.videoUrl && <video controls preload="metadata" src={resolveUrl(msg.videoUrl)} className="mt-2 max-h-64 max-w-full rounded-lg" />}
          </>
        )}
        <p className={cn("mt-1 text-[11px] leading-4", mine ? "text-right text-white/75" : "text-muted-foreground")}>
          {[mine ? realName(msg.senderName) || "Station" : "", clock(msg.createdAt, timezone), msg.isEdited && !deleted ? "Edited" : ""].filter(Boolean).join(" · ")}
        </p>
      </div>
    </div>
  );
}

function Messages({ list, timezone, onImage }: { list: ChatMessage[]; timezone: string; onImage: (url: string) => void }) {
  return list.map((m, i) => {
    const day = m.createdAt ? tableDay(m.createdAt, timezone) : "";
    const before = i > 0 ? list[i - 1].createdAt : undefined;
    const newDay = !!day && day !== (before ? tableDay(before, timezone) : "");
    return (
      <div key={messageId(m) ?? i} className="space-y-3">
        {newDay && <p className="text-center text-[11px] text-muted-foreground">{day === tableDay(new Date(), timezone) ? "Today" : day}</p>}
        <Bubble msg={m} timezone={timezone} onImage={onImage} />
      </div>
    );
  });
}

function EarlierPage({ stationId, thread, page, timezone, onImage }: { stationId: string; thread: ChatThread; page: number; timezone: string; onImage: (url: string) => void }) {
  const { currentData, isError } = useGetThreadQuery({ stationId, ...threadRef(thread), page, limit: PAGE_SIZE });
  if (!currentData) return <p className="text-center text-xs text-muted-foreground">{isError ? "Earlier messages could not be loaded." : "Loading earlier messages…"}</p>;
  return <Messages list={readPage(currentData).messages} timezone={timezone} onImage={onImage} />;
}

/**
 * Messages with one listener, newest at the bottom. It follows new messages unless the reader has
 * scrolled up. Give it a `key` per conversation so nothing of the previous one is kept.
 */
export function ConversationLog({ stationId, thread, timezone, className }: { stationId: string; thread: ChatThread; timezone: string; className?: string }) {
  const [viewer, setViewer] = useState<string | null>(null);
  const [pages, setPages] = useState(1);
  const boxRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const followRef = useRef(true);

  const { currentData, isError, refetch } = useGetThreadQuery({ stationId, ...threadRef(thread) }, { skip: !stationId });
  const { messages, total } = readPage(currentData);
  const last = messages[messages.length - 1];
  const lastId = last ? messageId(last) : undefined;
  const lastIsReply = last?.senderType === "station";

  // Pictures and new messages both change the height; stay at the bottom while following
  useEffect(() => {
    const box = boxRef.current;
    const content = contentRef.current;
    if (!box || !content) return;
    const observer = new ResizeObserver(() => {
      if (followRef.current) box.scrollTop = box.scrollHeight;
    });
    observer.observe(content);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!lastIsReply || !boxRef.current) return;
    followRef.current = true;
    boxRef.current.scrollTop = boxRef.current.scrollHeight;
  }, [lastId, lastIsReply]);

  const earlier = Array.from({ length: pages - 1 }, (_, i) => pages - i);

  return (
    <>
      <div
        ref={boxRef}
        tabIndex={0}
        role="log"
        aria-label="Conversation"
        onScroll={(e) => {
          const el = e.currentTarget;
          followRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
        className={cn("overflow-y-auto rounded-[10px] bg-[#e7ecf2] p-[15px] dark:bg-accent", className)}
      >
        <div ref={contentRef} className="space-y-3">
          {total > pages * PAGE_SIZE && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  followRef.current = false;
                  // At the very top the browser does not keep the reading position when rows are added above
                  if (boxRef.current && boxRef.current.scrollTop < 2) boxRef.current.scrollTop = 2;
                  setPages((p) => p + 1);
                }}
                className="min-h-[33px] rounded-lg border border-border bg-card px-3 text-xs hover:brightness-95"
              >
                Show earlier messages
              </button>
            </div>
          )}
          {earlier.map((p) => (
            <EarlierPage key={p} stationId={stationId} thread={thread} page={p} timezone={timezone} onImage={setViewer} />
          ))}
          {messages.length > 0 ? (
            <Messages list={messages} timezone={timezone} onImage={setViewer} />
          ) : (
            <p className="py-8 text-center text-[13px] text-muted-foreground">
              {isError ? (
                <>
                  The conversation could not be loaded.{" "}
                  <button type="button" onClick={() => refetch()} className="text-link hover:underline">Try again</button>
                </>
              ) : currentData ? (
                "No messages in this conversation yet."
              ) : (
                "Loading messages…"
              )}
            </p>
          )}
        </div>
      </div>
      <ImageLightboxModal isOpen={!!viewer} onClose={() => setViewer(null)} src={viewer} title="Photo" />
    </>
  );
}

export interface ReplyTemplate {
  _id: string;
  text: string;
}

export function TemplateSelect({ templates, value, onChange, id }: { templates: ReplyTemplate[]; value: string; onChange: (template?: ReplyTemplate) => void; id?: string }) {
  return (
    <select id={id} aria-label="Reply template" value={value} onChange={(e) => onChange(templates.find((t) => t._id === e.target.value))} className={cn(CONTROL, "h-[45px] text-sm font-normal")}>
      <option value="">Use a reply template</option>
      {templates.map((t) => (
        <option key={t._id} value={t._id}>{t.text.length > 110 ? `${t.text.slice(0, 110)}…` : t.text}</option>
      ))}
    </select>
  );
}

export interface ReplyDraft {
  text: string;
  template: string;
}
export const EMPTY_DRAFT: ReplyDraft = { text: "", template: "" };

/** Template list, text box and Send. Enter sends, Shift + Enter starts a new line. */
export function ReplyBar({ draft, onDraft, onSend, sending, templates }: { draft: ReplyDraft; onDraft: (d: ReplyDraft) => void; onSend: () => void; sending: boolean; templates: ReplyTemplate[] }) {
  const canSend = !!draft.text.trim() && !sending;
  return (
    <div className="space-y-2.5">
      {templates.length > 0 && <TemplateSelect templates={templates} value={draft.template} onChange={(t) => onDraft(t ? { text: t.text, template: t._id } : { ...draft, template: "" })} />}
      <form
        className="flex items-end gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSend) onSend();
        }}
      >
        <textarea
          rows={1}
          aria-label="Reply"
          placeholder="Write a reply"
          maxLength={1600}
          value={draft.text}
          onChange={(e) => onDraft({ ...draft, text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            if (canSend) onSend();
          }}
          className={cn(CONTROL, "max-h-32 min-h-[45px] flex-1 resize-none py-[11px] text-sm font-normal leading-[21px] [field-sizing:content]")}
        />
        <button type="submit" disabled={!canSend} className="mb-[2.5px] inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[var(--tab-active)] px-3.5 text-sm font-semibold text-white hover:brightness-110 disabled:cursor-default disabled:opacity-45">
          {sending && <Loader2 size={16} className="animate-spin" />}
          Send
        </button>
      </form>
    </div>
  );
}
