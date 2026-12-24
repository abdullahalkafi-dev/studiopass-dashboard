"use client";

import { useState } from "react";
import Link from "next/link";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { ImageLightboxModal } from "@/components/modals/image-lightbox-modal";
import { errorText, MessageLine, MessageStatus, StatusReplyTag, type ChatMessage } from "@/components/messages/parts";
import { TablePagination } from "@/components/shared/table-pagination";
import AudioPlayer from "@/components/ui/audio-player";
import { DialogCancel, DialogConfirm, Field, RequiredNote, SelectInput, TextArea, VaDialog } from "@/components/va/dialog";
import { PageTools } from "@/components/va/page-frame";
import { EmptyRow, RowActions, TableWrap } from "@/components/va/pieces";
import { FilterButton, SearchBox } from "@/components/va/toolbar";
import { useApproveMessageMutation, useGetPendingMessagesQuery, useRejectMessageMutation, useSendToOutputMutation } from "@/features/message/messageApi";
import { useCategory } from "@/hooks/use-category";
import { useDebounced } from "@/hooks/use-debounced";
import { useTimezone } from "@/hooks/use-timezone";
import { cn, resolveUrl } from "@/lib/utils";
import { useAppSelector } from "@/store/hooks";
import { tableDate } from "@/utils/table-format";

const PER_PAGE = 10;

interface Filters {
  type: string;
  time: string;
}
const NO_FILTERS: Filters = { type: "", time: "" };

function FilterDialog({ value, onApply, onClose }: { value: Filters; onApply: (f: Filters) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(value);
  const active = !!(value.type || value.time);
  return (
    <VaDialog
      title="Filter"
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault();
        onApply(draft);
      }}
      footer={
        <>
          <DialogCancel onClick={active ? () => onApply(NO_FILTERS) : onClose}>{active ? "Clear filters" : "Cancel"}</DialogCancel>
          <DialogConfirm type="submit">Filter</DialogConfirm>
        </>
      }
    >
      <Field label="Message type">
        <SelectInput value={draft.type} onChange={(e) => setDraft((d) => ({ ...d, type: e.target.value }))}>
          <option value="">All</option>
          <option value="text">Text</option>
          <option value="image">Photo</option>
          <option value="audio">Voice note</option>
        </SelectInput>
      </Field>
      <Field label="Received">
        <SelectInput value={draft.time} onChange={(e) => setDraft((d) => ({ ...d, time: e.target.value }))}>
          <option value="">Any time</option>
          <option value="today">Today</option>
          <option value="7days">Last 7 days</option>
          <option value="30days">Last 30 days</option>
        </SelectInput>
      </Field>
    </VaDialog>
  );
}

function RejectDialog({ msg, onClose, onDone }: { msg: ChatMessage; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [rejectMessage, { isLoading }] = useRejectMessageMutation();
  return (
    <VaDialog
      title="Reject message"
      onClose={onClose}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!reason.trim()) {
          setError("Write a reason.");
          return;
        }
        try {
          await rejectMessage({ id: msg.id, rejectionReason: reason.trim() }).unwrap();
          toast.success("Message rejected.");
          onDone();
        } catch (err) {
          setError(errorText(err, "The message was not rejected. Please try again."));
        }
      }}
      footer={
        <>
          <DialogCancel onClick={onClose} />
          <DialogConfirm type="submit" tone="danger" loading={isLoading}>Reject message</DialogConfirm>
        </>
      }
    >
      <RequiredNote />
      <div className="rounded-lg bg-tint px-3 py-2.5 text-[13px]">
        <StatusReplyTag msg={msg} />
        <MessageLine msg={msg} className="line-clamp-4" quoted />
      </div>
      <Field label="Reason" required error={error}>
        <TextArea data-autofocus maxLength={500} value={reason} onChange={(e) => { setReason(e.target.value); setError(""); }} aria-invalid={!!error} />
      </Field>
    </VaDialog>
  );
}

const ACTION = "inline-flex h-[33px] items-center gap-1.5 rounded-lg border border-border px-2.5 text-[13px] hover:bg-tint disabled:cursor-default disabled:opacity-45";

function Queue({ stationId }: { stationId?: string }) {
  const timezone = useTimezone();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<ChatMessage | null>(null);
  const term = useDebounced(search.trim());

  const { data, isLoading, isError, isFetching } = useGetPendingMessagesQuery({
    stationId,
    page,
    limit: PER_PAGE,
    search: term || undefined,
    type: filters.type || undefined,
    timeRange: filters.time || undefined,
  });
  const rows: ChatMessage[] = data?.data ?? [];
  const total: number = data?.meta?.total ?? 0;
  const pages: number = data?.meta?.totalPage ?? 1;
  // The last row of the last page was handled here or by a colleague
  if (data && !isFetching && page > Math.max(1, pages)) setPage(Math.max(1, pages));

  const [approveMessage, { isLoading: approving }] = useApproveMessageMutation();
  const [sendToOutput, { isLoading: sending }] = useSendToOutputMutation();
  const approve = async (id?: string) => {
    try {
      await approveMessage(id).unwrap();
      toast.success("Message approved. You can send it to TV now.");
    } catch (err) {
      toast.error(errorText(err, "The message was not approved. Please try again."));
    }
  };
  const output = async (id?: string) => {
    try {
      await sendToOutput(id).unwrap();
      toast.success("Message sent to TV.");
    } catch (err) {
      toast.error(errorText(err, "The message was not sent to TV. Please try again."));
    }
  };

  const narrowed = !!(term || filters.type || filters.time);
  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Message or phone" />
        <FilterButton onClick={() => setFiltering(true)} active={[filters.type, filters.time].filter(Boolean).length} />
      </PageTools>

      {/* On a phone the two buttons would cover the message, so the column scrolls with the rest */}
      <TableWrap stickyActions>
        <table className="min-w-[960px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Received</th>
              <th>MSISDN</th>
              <th>Message</th>
              <th>Show</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m, i) => (
              <tr key={m.id}>
                <td>{(page - 1) * PER_PAGE + i + 1}</td>
                <td className="whitespace-nowrap">{tableDate(m.createdAt, timezone)}</td>
                <td className="whitespace-nowrap">{m.msisdn || "—"}</td>
                <td className="min-w-[260px]">
                  <span className="flex items-center gap-2.5">
                    {m.imageUrl && (
                      <button type="button" onClick={() => setViewer(m.imageUrl ?? null)} aria-label="Open photo" className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-border">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={resolveUrl(m.imageUrl)} alt="" className="h-full w-full object-cover" />
                      </button>
                    )}
                    <span className="min-w-0">
                      <StatusReplyTag msg={m} />
                      <MessageLine msg={m} quoted />
                      {m.audioUrl && <span className="mt-1.5 block"><AudioPlayer src={resolveUrl(m.audioUrl)} duration={m.audioDuration ?? undefined} waveform={m.waveform ?? undefined} /></span>}
                    </span>
                  </span>
                </td>
                <td>{m.showName || "—"}</td>
                <td><MessageStatus status={m.status} /></td>
                <td>
                  <RowActions>
                    {m.status === "pending" && (
                      <>
                        <button type="button" disabled={approving} onClick={() => approve(m.id)} className={ACTION}>Approve</button>
                        <button type="button" onClick={() => setRejecting(m)} className={cn(ACTION, "text-danger-ink")}>Reject</button>
                      </>
                    )}
                    {m.status === "approved" && (
                      <button type="button" disabled={sending} onClick={() => output(m.id)} className={cn(ACTION, "text-link")}><Send size={15} />Send to TV</button>
                    )}
                  </RowActions>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={7}>
                {isLoading ? "Loading messages…" : isError ? "The queue could not be loaded. Please try again." : narrowed ? "No messages match this search." : "The queue is clear. New TV messages appear here for approval."}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={pages} totalItems={total} itemLabel="messages" setPg={setPage} shown={rows.length} />

      {filtering && <FilterDialog value={filters} onClose={() => setFiltering(false)} onApply={(f) => { setFilters(f); setPage(1); setFiltering(false); }} />}
      {rejecting && <RejectDialog msg={rejecting} onClose={() => setRejecting(null)} onDone={() => setRejecting(null)} />}
      <ImageLightboxModal isOpen={!!viewer} onClose={() => setViewer(null)} src={viewer} title="Photo" />
    </>
  );
}

export default function ApprovalQueueContent() {
  const { category } = useCategory();
  const stationId = useAppSelector((s) => s.auth.user?.stationId);
  if (category !== "tv") {
    return (
      <div className="border-t border-border px-4 py-16 text-center">
        <h2 className="text-[17px] font-semibold">Only TV stations have an approval queue</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Messages to radio stations and channels are delivered right away.</p>
        <Link href="/messages" className="mt-4 inline-flex h-10 items-center rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:brightness-110">All Messages</Link>
      </div>
    );
  }
  return <Queue stationId={stationId ?? undefined} />;
}
