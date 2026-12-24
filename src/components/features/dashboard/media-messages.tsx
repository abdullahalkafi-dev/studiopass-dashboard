"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ConversationLog, EMPTY_DRAFT, ReplyBar, type ReplyDraft } from "@/components/messages/conversation";
import { errorText, listenerLabel, ListenerAvatar, previewText, shortWhen, threadKey, threadRef, type ChatThread } from "@/components/messages/parts";
import { CountTabs, Panel } from "@/components/va/pieces";
import { useGetThreadQuery, useSendReplyMutation } from "@/features/message/messageApi";
import { cn } from "@/lib/utils";
import { PanelLink, PanelNote } from "./parts";

/**
 * Messages of the show on air, with a reply box. Give it a `key` per show so the selection and
 * drafts of the last show are not kept.
 */
export function MediaMessages({
  stationId,
  threads,
  timezone,
  onShow,
  loading,
  failed,
  onRetry,
  pollingInterval,
  className,
}: {
  stationId: string;
  threads: ChatThread[];
  timezone: string;
  onShow: boolean;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  pollingInterval: number;
  className?: string;
}) {
  const [filter, setFilter] = useState<"all" | "unreplied">("all");
  const [picked, setPicked] = useState<string>("");
  const [drafts, setDrafts] = useState<Record<string, ReplyDraft>>({});
  const [sendReply, { isLoading: sending }] = useSendReplyMutation();

  const unreplied = threads.filter((t) => (t.unrepliedCount ?? 0) > 0);
  const shown = filter === "unreplied" ? unreplied : threads;
  const thread = threads.find((t) => threadKey(t) === picked) ?? shown[0] ?? null;
  const openKey = thread ? threadKey(thread) : "";
  const draft = drafts[openKey] ?? EMPTY_DRAFT;
  const setDraft = (key: string, d: ReplyDraft) => setDrafts((all) => ({ ...all, [key]: d }));

  // Same cache entry as the conversation below, so this keeps it fresh when live updates are down
  useGetThreadQuery({ stationId, ...(thread ? threadRef(thread) : {}) }, { skip: !stationId || !thread, pollingInterval, skipPollingIfUnfocused: true });

  const send = async () => {
    if (!thread || sending || !draft.text.trim()) return;
    // Keep the conversation open once replied, even when it leaves the "Needs reply" list
    setPicked(openKey);
    try {
      await sendReply({ stationId, ...threadRef(thread), content: draft.text.trim() }).unwrap();
      setDraft(openKey, EMPTY_DRAFT);
      toast.success("Reply sent.");
    } catch (err) {
      toast.error(errorText(err, "The reply was not sent. Please try again."));
    }
  };

  return (
    <Panel className={className} title="Live listener messages" action={<PanelLink href="/messages">All messages</PanelLink>}>
      {!onShow ? (
        <PanelNote title="No show on air">Messages show here while a show is on air.</PanelNote>
      ) : (
        <>
          <CountTabs
            label="Messages"
            value={filter}
            onChange={(f) => {
              setFilter(f);
              setPicked("");
            }}
            items={[
              { id: "all", label: "All", count: threads.length },
              { id: "unreplied", label: "Needs reply", count: unreplied.length },
            ]}
          />
          <ul aria-label="Conversations" className="max-h-[230px] space-y-0.5 overflow-y-auto">
            {shown.map((t) => {
              const key = threadKey(t);
              const waiting = t.unrepliedCount ?? 0;
              return (
                <li key={key}>
                  <button type="button" aria-current={key === openKey} onClick={() => setPicked(key)} className={cn("flex w-full items-center gap-2.5 rounded-lg px-3 py-[7px] text-left hover:bg-tint", key === openKey && "bg-[#e7ecf2] dark:bg-accent")}>
                    <ListenerAvatar name={listenerLabel(t)} src={t.listenerAvatar} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{listenerLabel(t)}</span>
                      <span className="block truncate text-xs text-muted-foreground">{previewText(t.lastMessage) || "No text"}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                      {shortWhen(t.lastTime, timezone)}
                      {waiting > 0 && (
                        <span title={`${waiting} without a reply`} className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-filter px-1 text-[11px] font-semibold text-white">
                          {waiting > 99 ? "99+" : waiting}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
            {!shown.length && (
              <li className="py-7 text-center text-[13px] text-muted-foreground">
                {loading ? (
                  "Loading messages…"
                ) : failed ? (
                  <>
                    Messages could not be loaded.{" "}
                    <button type="button" onClick={onRetry} className="text-link hover:underline">Try again</button>
                  </>
                ) : filter === "unreplied" && threads.length ? (
                  "Every message has a reply."
                ) : (
                  "No messages for this show yet."
                )}
              </li>
            )}
          </ul>

          {thread && (
            <div className="mt-3 space-y-2.5 border-t border-border pt-3">
              <p className="truncate text-[13px] text-muted-foreground">
                Replying to <strong className="font-semibold text-foreground">{listenerLabel(thread)}</strong>
              </p>
              <ConversationLog key={openKey} stationId={stationId} thread={thread} timezone={timezone} className="h-[300px]" />
              <ReplyBar draft={draft} onDraft={(d) => setDraft(openKey, d)} onSend={send} sending={sending} templates={[]} />
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
