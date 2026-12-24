"use client";

import { useState } from "react";
import { Radio } from "lucide-react";
import { toast } from "sonner";
import { ConversationLog, TemplateSelect, type ReplyTemplate } from "@/components/messages/conversation";
import { errorText, listenerLabel, ListenerAvatar, previewText, threadKey, threadRef, type ChatThread } from "@/components/messages/parts";
import { TablePagination } from "@/components/shared/table-pagination";
import { DetailRow, DialogCancel, DialogConfirm, Field, VaDialog } from "@/components/va/dialog";
import { PageHeading, PageTools } from "@/components/va/page-frame";
import { EmptyRow, StateBadge, TableWrap } from "@/components/va/pieces";
import { SearchBox, ToolSelect } from "@/components/va/toolbar";
import { useGetThreadsQuery, useSendReplyMutation } from "@/features/message/messageApi";
import { useGetMyShowsQuery } from "@/features/show/showApi";
import { useGetTemplatesQuery } from "@/features/template/templateApi";
import { useCategory } from "@/hooks/use-category";
import { useTimezone } from "@/hooks/use-timezone";
import { useAppSelector } from "@/store/hooks";
import { tableDate } from "@/utils/table-format";

const PER_PAGE = 10;
const LOADED = 100;
const TYPE: Record<string, string> = { radio: "Radio", tv: "TV", channel: "Channel" };

/** The server masks numbers for presenters. A full number is still hidden here. */
function maskPhone(phone: string): string {
  if (!phone || phone.includes("*") || phone.length < 8) return phone;
  const plus = phone.startsWith("+") ? "+" : "";
  const digits = phone.slice(plus.length);
  return `${plus}${digits.slice(0, 4)}${"*".repeat(Math.max(1, digits.length - 7))}${digits.slice(-3)}`;
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center border-t border-border px-4 py-16 text-center">
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-full bg-tint text-link"><Radio size={26} /></span>
      <h2 className="text-[17px] font-semibold">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{children}</p>
    </div>
  );
}

/** A presenter answers with the station's templates only; the server refuses any other text. */
function ConversationDialog({ stationId, thread, showName, timezone, onClose }: { stationId: string; thread: ChatThread; showName: string; timezone: string; onClose: () => void }) {
  const { data, isLoading } = useGetTemplatesQuery({});
  const templates: ReplyTemplate[] = data?.data ?? [];
  const [template, setTemplate] = useState<ReplyTemplate>();
  const [sendReply, { isLoading: sending }] = useSendReplyMutation();

  const send = async () => {
    if (!template || sending) return;
    try {
      await sendReply({ stationId, ...threadRef(thread), content: template.text.trim(), templateUsed: template._id }).unwrap();
      toast.success("Reply sent.");
      onClose();
    } catch (err) {
      toast.error(errorText(err, "The reply was not sent. Please try again."));
    }
  };

  return (
    <VaDialog
      title={listenerLabel({ ...thread, msisdn: maskPhone(thread.msisdn) })}
      onClose={onClose}
      footer={
        <>
          <DialogCancel onClick={onClose} />
          <DialogConfirm onClick={send} loading={sending} disabled={!template}>Send reply</DialogConfirm>
        </>
      }
    >
      <div className="-mt-3.5">
        <DetailRow label="Phone">{maskPhone(thread.msisdn) || "—"}</DetailRow>
        <DetailRow label="Show">{showName || "—"}</DetailRow>
        {thread.stationName && <DetailRow label="Station">{thread.stationName}</DetailRow>}
        <DetailRow label="Received">{tableDate(thread.lastTime, timezone)}</DetailRow>
      </div>
      <ConversationLog stationId={stationId} thread={thread} timezone={timezone} className="h-[320px] max-h-[45dvh]" />
      {templates.length ? (
        <Field label="Reply template" required htmlFor="presenter-template">
          <TemplateSelect id="presenter-template" templates={templates} value={template?._id ?? ""} onChange={setTemplate} />
          {template && <p className="whitespace-pre-wrap rounded-lg bg-tint px-3 py-2.5 text-[13px] font-normal [overflow-wrap:anywhere]">{template.text}</p>}
        </Field>
      ) : (
        <p className="text-[13px] text-muted-foreground">{isLoading ? "Loading reply templates…" : "There are no reply templates yet. Ask your station admin to add one, then you can reply."}</p>
      )}
    </VaDialog>
  );
}

export default function PresenterMessagesContent() {
  const stationId = useAppSelector((s) => s.auth.user?.stationId ?? "");
  const timezone = useTimezone();
  const { category } = useCategory();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<ChatThread | null>(null);

  const { data: myShowsRes, isLoading: showsLoading, isError: showsFailed } = useGetMyShowsQuery(undefined, { pollingInterval: 30000, skipPollingIfUnfocused: true });
  const myShows = (myShowsRes?.data ?? myShowsRes) as { assigned?: boolean; currentShow?: { name?: string } | null } | undefined;
  const currentShow = myShows?.currentShow ?? null;
  const onAir = !!myShows?.assigned && !!currentShow;

  const { data, isLoading, isError, isFetching } = useGetThreadsQuery(
    { stationId, page: 1, limit: LOADED },
    { skip: !stationId || !onAir, pollingInterval: 10000, skipPollingIfUnfocused: true },
  );

  if (showsLoading) return <p className="py-11 text-center text-[13px] text-muted-foreground">Loading your show…</p>;
  if (showsFailed && !myShows) return <Notice title="Your show could not be loaded">Check the connection and open this page again.</Notice>;
  if (!myShows?.assigned) return <Notice title="No show assigned">Ask your station admin to add you to a show.</Notice>;
  // Conversations of the show that just ended must not stay on screen
  if (!currentShow) return <Notice title="No show on air">Messages appear here only while your show is live. When your next show starts, you see the messages of that show.</Notice>;

  const threads: ChatThread[] = data?.data ?? [];
  const total: number = data?.meta?.total ?? threads.length;
  const q = search.trim().toLowerCase();
  const isNew = (t: ChatThread) => (t.unrepliedCount ?? 0) > 0;
  const found = threads.filter((t) => (!q || `${t.listenerName ?? ""} ${t.lastMessage ?? ""}`.toLowerCase().includes(q)) && (!status || isNew(t) === (status === "new")));
  const pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
  const at = Math.min(page, pages);
  const rows = found.slice((at - 1) * PER_PAGE, at * PER_PAGE);

  return (
    <>
      <PageHeading note={currentShow.name} />
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Listener or message" />
        <ToolSelect aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All status</option>
          <option value="new">New</option>
          <option value="replied">Replied</option>
        </ToolSelect>
      </PageTools>

      <TableWrap stickyActions>
        <table className="min-w-[860px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Listener</th>
              <th>Message</th>
              <th>Type</th>
              <th>Received</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => {
              const name = listenerLabel({ ...t, msisdn: maskPhone(t.msisdn) });
              return (
                <tr key={threadKey(t)}>
                  <td>{(at - 1) * PER_PAGE + i + 1}</td>
                  <td>
                    <span className="flex items-center gap-2.5 whitespace-nowrap">
                      <ListenerAvatar name={name} src={t.listenerAvatar} />
                      {name}
                    </span>
                  </td>
                  <td className="min-w-[220px]"><span className="line-clamp-2 [overflow-wrap:anywhere]">{previewText(t.lastMessage) || "—"}</span></td>
                  <td>{TYPE[category] ?? "Radio"}</td>
                  <td className="whitespace-nowrap">{tableDate(t.lastTime, timezone)}</td>
                  <td><StateBadge on={isNew(t)}>{isNew(t) ? "New" : "Replied"}</StateBadge></td>
                  <td>
                    <button type="button" onClick={() => setViewing(t)} aria-label={`Open conversation with ${name}`} className="h-9 rounded-lg bg-[#e3ac12] px-3.5 text-[13px] font-semibold text-white hover:brightness-105">
                      Open
                    </button>
                  </td>
                </tr>
              );
            })}
            {!rows.length && (
              <EmptyRow colSpan={7}>
                {isLoading ? "Loading messages…" : isError ? "Messages could not be loaded. Please try again." : threads.length ? "No messages match this search." : "No messages for this show yet."}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={at} totalPages={pages} totalItems={found.length} itemLabel="messages" setPg={setPage} shown={rows.length} />
      {total > threads.length && <p className="px-4 text-xs text-muted-foreground">Only the {LOADED} newest conversations of this show are listed.</p>}

      {viewing && <ConversationDialog key={threadKey(viewing)} stationId={stationId} thread={viewing} showName={viewing.showName || currentShow.name || ""} timezone={timezone} onClose={() => setViewing(null)} />}
    </>
  );
}
