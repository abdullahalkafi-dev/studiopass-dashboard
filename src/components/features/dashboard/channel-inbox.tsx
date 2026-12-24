"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ConversationLog, EMPTY_DRAFT, ReplyBar, type ReplyDraft } from "@/components/messages/conversation";
import { errorText, listenerLabel, ListenerAvatar, previewText, realName, shortWhen, threadKey, threadRef, type ChatThread } from "@/components/messages/parts";
import { Panel } from "@/components/va/pieces";
import { useSendReplyMutation } from "@/features/message/messageApi";
import { cn } from "@/lib/utils";
import { PanelLink } from "./parts";

/** The latest conversations of a chat channel, with a reply box for the open one. */
export function ChannelInbox({ stationId, threads, timezone, loading, failed, onRetry }: { stationId: string; threads: ChatThread[]; timezone: string; loading: boolean; failed: boolean; onRetry: () => void }) {
  const [first, setFirst] = useState<ChatThread | null>(null);
  const [picked, setPicked] = useState<ChatThread | null>(null);
  const [drafts, setDrafts] = useState<Record<string, ReplyDraft>>({});
  const [sendReply, { isLoading: sending }] = useSendReplyMutation();

  // The newest conversation opens once, and stays open when a newer message reorders the list
  if (!first && threads.length) setFirst(threads[0]);

  const open = picked ?? first;
  const openKey = open ? threadKey(open) : "";
  const thread = threads.find((t) => threadKey(t) === openKey) ?? open;
  const draft = drafts[openKey] ?? EMPTY_DRAFT;
  const setDraft = (key: string, d: ReplyDraft) => setDrafts((all) => ({ ...all, [key]: d }));

  const send = async () => {
    if (!thread || sending || !draft.text.trim()) return;
    try {
      await sendReply({ stationId, ...threadRef(thread), content: draft.text.trim() }).unwrap();
      setDraft(openKey, EMPTY_DRAFT);
      toast.success("Reply sent.");
    } catch (err) {
      toast.error(errorText(err, "The reply was not sent. Please try again."));
    }
  };

  return (
    <Panel title="Incoming messages" className="mb-4" action={<PanelLink href="/messages">Full chat</PanelLink>}>
      <div className="grid gap-4 lg:h-[500px] lg:grid-cols-[minmax(260px,38%)_1fr]">
        <ul aria-label="Conversations" className="min-h-0 space-y-0.5 overflow-y-auto max-lg:max-h-[300px]">
          {threads.map((t) => {
            const key = threadKey(t);
            const name = realName(t.listenerName);
            const waiting = t.unrepliedCount ?? 0;
            return (
              <li key={key}>
                <button type="button" aria-current={key === openKey} onClick={() => setPicked(t)} className={cn("flex w-full items-center gap-2.5 rounded-lg px-3 py-[7px] text-left hover:bg-tint", key === openKey && "bg-[#e7ecf2] dark:bg-accent")}>
                  <ListenerAvatar name={name} src={t.listenerAvatar} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm">{name || t.msisdn}</span>
                      {name && <span className="shrink-0 text-xs">{t.msisdn}</span>}
                    </span>
                    <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate">{previewText(t.lastMessage) || "No text"}</span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        {shortWhen(t.lastTime, timezone)}
                        {waiting > 0 && (
                          <span title={`${waiting} without a reply`} className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-filter px-1 text-[11px] font-semibold text-white">
                            {waiting > 99 ? "99+" : waiting}
                          </span>
                        )}
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
          {!threads.length && (
            <li className="px-3 py-9 text-center text-[13px] text-muted-foreground">
              {loading ? (
                "Loading conversations…"
              ) : failed ? (
                <>
                  Conversations could not be loaded.{" "}
                  <button type="button" onClick={onRetry} className="text-link hover:underline">Try again</button>
                </>
              ) : (
                "No messages from listeners yet."
              )}
            </li>
          )}
        </ul>

        <div className="flex min-h-0 min-w-0 flex-col gap-3 max-lg:h-[460px]">
          {thread ? (
            <>
              <div className="flex items-center gap-2.5">
                <ListenerAvatar name={listenerLabel(thread)} src={thread.listenerAvatar} />
                <div className="min-w-0">
                  <h3 className="truncate text-[15px] font-semibold leading-5">{listenerLabel(thread)}</h3>
                  {realName(thread.listenerName) && <p className="truncate text-xs text-muted-foreground">{thread.msisdn}</p>}
                </div>
              </div>
              <ConversationLog key={openKey} stationId={stationId} thread={thread} timezone={timezone} className="min-h-0 flex-1" />
              <ReplyBar draft={draft} onDraft={(d) => setDraft(openKey, d)} onSend={send} sending={sending} templates={[]} />
            </>
          ) : (
            <div className="grid flex-1 place-items-center rounded-[10px] bg-[#e7ecf2] p-6 text-center text-[13px] text-muted-foreground dark:bg-accent">
              {loading ? "Loading conversations…" : "Messages from your listeners appear here."}
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}
