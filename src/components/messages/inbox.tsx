"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { PageTools } from "@/components/va/page-frame";
import { SearchBox } from "@/components/va/toolbar";
import { useCallContext } from "@/contexts/call-context";
import { useRole } from "@/contexts/role-context";
import { useGetThreadsQuery, useSendReplyMutation } from "@/features/message/messageApi";
import { useGetTemplatesQuery } from "@/features/template/templateApi";
import { useTimezone } from "@/hooks/use-timezone";
import { cn } from "@/lib/utils";
import { ConversationLog, EMPTY_DRAFT, ReplyBar, type ReplyDraft, type ReplyTemplate } from "./conversation";
import { errorText, listenerLabel, ListenerAvatar, previewText, realName, shortWhen, threadKey, threadRef, type ChatThread } from "./parts";

const PER_PAGE = 100;

/** Name, last message, or phone. A number typed as 0772… also finds +256772… */
const matches = (t: ChatThread, query: string) => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (`${t.listenerName ?? ""} ${t.msisdn} ${t.lastMessage ?? ""}`.toLowerCase().includes(q)) return true;
  const digits = q.replace(/[\s+-]/g, "").replace(/^0+/, "");
  return /^\d{3,}$/.test(digits) && t.msisdn.includes(digits);
};

/** Live conversations of one station: the list on the left, the open conversation on the right. */
export function Inbox({ stationId }: { stationId: string }) {
  const role = useRole();
  const timezone = useTimezone();
  const { isInCall } = useCallContext();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [first, setFirst] = useState<ChatThread | null>(null);
  const [picked, setPicked] = useState<ChatThread | null>(null);
  const [drafts, setDrafts] = useState<Record<string, ReplyDraft>>({});

  const { data, isLoading, isError, refetch } = useGetThreadsQuery({ stationId, page, limit: PER_PAGE }, { skip: !stationId });
  const threads: ChatThread[] = data?.data ?? [];
  const total: number = data?.meta?.total ?? threads.length;
  const pages: number = data?.meta?.totalPage ?? 1;

  // The newest conversation opens by itself once. It stays open when a newer message reorders the list.
  if (!first && threads.length) setFirst(threads[0]);

  const open = picked ?? first;
  const openKey = open ? threadKey(open) : "";
  const thread = threads.find((t) => threadKey(t) === openKey) ?? open;
  const shown = threads.filter((t) => matches(t, search));

  // The server gives templates to the station admin only; a media account would get a refusal
  const { data: templatesData } = useGetTemplatesQuery({}, { skip: role !== "station_admin" });
  const templates: ReplyTemplate[] = templatesData?.data ?? [];

  const [sendReply, { isLoading: sending }] = useSendReplyMutation();
  const draft = drafts[openKey] ?? EMPTY_DRAFT;
  const setDraft = (key: string, d: ReplyDraft) => setDrafts((all) => ({ ...all, [key]: d }));

  const send = async () => {
    if (!thread || sending || !draft.text.trim()) return;
    const content = draft.text.trim();
    const usesTemplate = templates.some((t) => t._id === draft.template && t.text.trim() === content);
    try {
      await sendReply({ stationId, ...threadRef(thread), content, templateUsed: usesTemplate ? draft.template : undefined }).unwrap();
      setDraft(openKey, EMPTY_DRAFT);
      toast.success("Reply sent.");
    } catch (err) {
      toast.error(errorText(err, "The reply was not sent. Please try again."));
    }
  };

  if (!stationId) return <p className="py-11 text-center text-[13px] text-muted-foreground">Your account has no station yet, so there are no messages to show.</p>;

  return (
    <div className={cn("@container", isInCall ? "pb-[92px] [--inbox-offset:304px]" : "[--inbox-offset:212px]")}>
      <PageTools>
        <SearchBox value={search} onChange={setSearch} placeholder="Name or phone" className={cn(picked && "max-md:hidden")} />
      </PageTools>

      <div className="grid gap-[18px] @2xl:h-[calc(100dvh-var(--inbox-offset))] @2xl:min-h-[480px] @2xl:grid-cols-[minmax(260px,30%)_1fr] @2xl:px-4 @2xl:pt-1">
        <section aria-label="Conversations" className={cn("flex min-h-0 min-w-0 flex-col", picked && "@max-2xl:hidden")}>
          <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
            {shown.map((t) => {
              const key = threadKey(t);
              const name = realName(t.listenerName);
              const waiting = t.unrepliedCount ?? 0;
              return (
                <li key={key}>
                  <button
                    type="button"
                    aria-current={key === openKey}
                    onClick={() => setPicked(t)}
                    className={cn("flex w-full items-center gap-2.5 rounded-lg px-3.5 py-[7px] text-left hover:bg-tint", key === openKey && "@2xl:bg-[#e7ecf2] @2xl:dark:bg-accent")}
                  >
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
            {!shown.length && (
              <li className="px-3.5 py-9 text-center text-[13px] text-muted-foreground">
                {isLoading ? (
                  "Loading conversations…"
                ) : isError ? (
                  <>
                    Conversations could not be loaded.{" "}
                    <button type="button" onClick={() => refetch()} className="text-link hover:underline">Try again</button>
                  </>
                ) : threads.length ? (
                  "No conversation matches this search."
                ) : (
                  "No messages from listeners yet."
                )}
              </li>
            )}
          </ul>
          {total > 0 && (
            <div className="flex min-h-10 shrink-0 items-center justify-between gap-2 px-3.5 pt-2 text-xs text-muted-foreground">
              <span>{total.toLocaleString("en-US")} conversation{total === 1 ? "" : "s"}{pages > 1 && ` · Page ${page} of ${pages}`}</span>
              {pages > 1 && (
                <span className="flex">
                  <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="h-[33px] rounded-lg px-2.5 hover:bg-tint disabled:opacity-45">Newer</button>
                  <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="h-[33px] rounded-lg px-2.5 hover:bg-tint disabled:opacity-45">Older</button>
                </span>
              )}
            </div>
          )}
        </section>

        <section aria-label="Open conversation" className={cn("flex min-h-0 min-w-0 flex-col gap-4 @max-2xl:h-[calc(100dvh-var(--inbox-offset)+22px)] @max-2xl:min-h-[380px]", !picked && "@max-2xl:hidden")}>
          {thread ? (
            <>
              <div className="flex min-h-[35px] items-center gap-2.5">
                <button type="button" aria-label="Back to conversations" onClick={() => setPicked(null)} className="-ml-1 grid h-10 w-10 shrink-0 place-items-center rounded-lg hover:bg-tint @2xl:hidden">
                  <ArrowLeft size={20} />
                </button>
                <ListenerAvatar name={listenerLabel(thread)} src={thread.listenerAvatar} />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[17px] font-semibold leading-[22px] tracking-[-0.25px]">{listenerLabel(thread)}</h2>
                  <p className="truncate text-xs text-muted-foreground">{[realName(thread.listenerName) && thread.msisdn, thread.showName].filter(Boolean).join(" · ")}</p>
                </div>
                {role === "station_admin" && (
                  <Link
                    href={`/crm?search=${encodeURIComponent(thread.msisdn)}`}
                    className="inline-flex h-[33px] shrink-0 items-center rounded-lg border border-border px-3 text-[13px] hover:bg-tint"
                  >
                    CRM profile
                  </Link>
                )}
              </div>
              <ConversationLog key={openKey} stationId={stationId} thread={thread} timezone={timezone} className="min-h-0 flex-1" />
              <ReplyBar draft={draft} onDraft={(d) => setDraft(openKey, d)} onSend={send} sending={sending} templates={templates} />
            </>
          ) : (
            <div className="grid flex-1 place-items-center rounded-[10px] bg-[#e7ecf2] p-6 text-center text-[13px] text-muted-foreground dark:bg-accent">
              {isLoading ? "Loading conversations…" : "Messages from your listeners appear here."}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
