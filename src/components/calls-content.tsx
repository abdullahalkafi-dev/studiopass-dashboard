"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ArrowRightLeft, Loader2, Mic, MicOff, Phone, PhoneOff, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { ListenerAvatar } from "@/components/messages/parts";
import { TablePagination } from "@/components/shared/table-pagination";
import { PageTools } from "@/components/va/page-frame";
import { CountTabs, EmptyRow, Panel, TableWrap, ToneBadge, type TabItem, type Tone } from "@/components/va/pieces";
import { DownloadButton, GhostAction } from "@/components/va/toolbar";
import { useCallContext, type ActiveCallData, type WaitingCallItem } from "@/contexts/call-context";
import { callApi, useGetStationCallsQuery } from "@/features/call/callApi";
import { useTimezone } from "@/hooks/use-timezone";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchAllRows } from "@/utils/fetch-all";
import { saveFile, tableDate, toCsv } from "@/utils/table-format";
import { formatDuration } from "@/utils/time-utils";

const PER_PAGE = 10;
const FINISHED = "completed,missed,rejected,cancelled";

interface CallRecord {
  _id: string;
  startedBy?: { fullName?: string; phone?: string; avatar?: string } | string;
  show?: { name?: string } | string;
  startedAt?: string;
  status: string;
  duration?: number | null;
  stationTimezone?: string;
}

const STATUS: Record<string, { label: string; tone: Tone }> = {
  completed: { label: "Answered", tone: "ok" },
  missed: { label: "Missed", tone: "bad" },
  rejected: { label: "Declined", tone: "wait" },
  cancelled: { label: "Cancelled", tone: "off" },
};

const callId = (c: WaitingCallItem) => c._id || c.callId || "";

const callerOf = (c: WaitingCallItem) => {
  const by = typeof c.startedBy === "object" ? c.startedBy : undefined;
  return { callerName: c.callerName || by?.fullName || "", callerPhone: c.callerPhone || by?.phone || "", callerAvatar: c.callerAvatar || by?.avatar || "", showName: c.showName };
};

const waited = (since: string | undefined, now: number) => {
  const s = since ? Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000)) : 0;
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
};

const BUTTON = "inline-flex h-10 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-[filter] hover:brightness-110 disabled:cursor-default disabled:opacity-45";
const QUIET = "border border-border bg-card font-normal text-foreground hover:bg-tint hover:brightness-100";

function Spinner({ on, children }: { on: boolean; children: ReactNode }) {
  return on ? <Loader2 size={16} className="animate-spin" /> : children;
}

/** A waiting caller. Accept connects at once; while on a call it switches to this caller and ends the current one. */
function WaitingCaller({ call, now, onCall, accepting, declining, onAccept, onDecline }: { call: WaitingCallItem; now: number; onCall: boolean; accepting: boolean; declining: boolean; onAccept: () => void; onDecline: () => void }) {
  const { callerName, callerPhone, callerAvatar, showName } = callerOf(call);
  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-border py-3 last:border-0">
      <ListenerAvatar name={callerName} src={callerAvatar} />
      <div className="min-w-0 flex-1 basis-[130px]">
        <p className="truncate text-sm font-medium">{callerName || "Listener"}</p>
        <p className="truncate text-xs text-muted-foreground">{[callerPhone, showName].filter(Boolean).join(" · ")}</p>
        <p className="text-xs tabular-nums text-muted-foreground">Waiting {waited(call.waitStartedAt || call.startedAt, now)}</p>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onAccept} disabled={accepting || declining} title={onCall ? "Switch to this caller. The current call ends." : "Accept and connect now"} className={cn(BUTTON, "bg-primary text-primary-foreground")}>
          <Spinner on={accepting}>{onCall ? <ArrowRightLeft size={16} /> : <Phone size={16} />}</Spinner>
          {onCall ? "Switch" : "Accept"}
        </button>
        <button type="button" onClick={onDecline} disabled={accepting || declining} title="Decline and refund the caller" className={cn(BUTTON, QUIET, "text-danger-ink")}>
          <Spinner on={declining}><PhoneOff size={16} /></Spinner>
          Decline
        </button>
      </div>
    </li>
  );
}

function OnAirCall({ call, duration, muted, ending, onMute, onEnd }: { call: ActiveCallData; duration: number; muted: boolean; ending: boolean; onMute: () => void; onEnd: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
      <ListenerAvatar name={call.callerName} src={call.callerAvatar} className="h-16 w-16" />
      <div className="min-w-0 flex-1 basis-[220px]">
        <p className="truncate text-[17px] font-semibold">{call.callerName || "Listener"}</p>
        <p className="truncate text-sm text-muted-foreground">{[call.callerPhone, call.showName].filter(Boolean).join(" · ")}</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums" aria-label="Call time">{formatDuration(duration)}</p>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onMute} aria-pressed={muted} className={cn(BUTTON, QUIET, muted && "border-current text-[#b86800] dark:text-[#ffc566]")}>
          {muted ? <MicOff size={16} /> : <Mic size={16} />}
          {muted ? "Unmute" : "Mute"}
        </button>
        <button type="button" onClick={onEnd} disabled={ending} className={cn(BUTTON, "bg-[#c23350] text-white")}>
          <Spinner on={ending}><PhoneOff size={16} /></Spinner>
          End call
        </button>
      </div>
    </div>
  );
}

function CallHistory({ stationId, timezone }: { stationId: string; timezone: string }) {
  const [tab, setTab] = useState("all");
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, isFetching } = useGetStationCallsQuery({ stationId, status: tab === "all" ? FINISHED : tab, page, limit: PER_PAGE });
  const rows: CallRecord[] = data?.data ?? [];
  const total: number = data?.meta?.total ?? rows.length;
  const pages: number = data?.meta?.totalPage ?? 1;

  const [loadCalls] = callApi.useLazyGetStationCallsQuery();
  const [exporting, setExporting] = useState(false);
  const download = async () => {
    setExporting(true);
    try {
      const { rows: all, cut } = await fetchAllRows<CallRecord>((at, limit) => loadCalls({ stationId, status: tab === "all" ? FINISHED : tab, page: at, limit }).unwrap());
      if (!all.length) {
        toast.info("There is nothing to download.");
        return;
      }
      const head = ["S/N", "Caller", "Phone", "Show", "Received", "Duration", "Status"];
      const body = all.map((c, i) => {
        const by = typeof c.startedBy === "object" ? c.startedBy : undefined;
        return [i + 1, by?.fullName, by?.phone, typeof c.show === "object" ? c.show?.name : "", tableDate(c.startedAt, c.stationTimezone || timezone), c.duration ? formatDuration(c.duration) : "", STATUS[c.status]?.label ?? c.status];
      });
      saveFile(toCsv([head, ...body]), "calls.csv");
      if (cut) toast.warning("The list is very long. Only the first part was downloaded.");
      else toast.success("Calls downloaded.");
    } catch {
      toast.error("The download didn't work. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  // The server has no summary for calls, so each tab reads its own total
  const all = useGetStationCallsQuery({ stationId, status: FINISHED, page: 1, limit: 1 }).data?.meta?.total;
  const completed = useGetStationCallsQuery({ stationId, status: "completed", page: 1, limit: 1 }).data?.meta?.total;
  const missed = useGetStationCallsQuery({ stationId, status: "missed", page: 1, limit: 1 }).data?.meta?.total;
  const rejected = useGetStationCallsQuery({ stationId, status: "rejected", page: 1, limit: 1 }).data?.meta?.total;
  const cancelled = useGetStationCallsQuery({ stationId, status: "cancelled", page: 1, limit: 1 }).data?.meta?.total;
  const tabs: TabItem<string>[] = [
    { id: "all", label: "All calls", count: all },
    { id: "completed", label: "Answered", count: completed, tone: "ok" },
    { id: "missed", label: "Missed", count: missed, tone: "bad" },
    { id: "rejected", label: "Declined", count: rejected },
    { id: "cancelled", label: "Cancelled", count: cancelled },
  ];

  return (
    <>
      <PageTools>
        <DownloadButton onClick={download} loading={exporting} disabled={!rows.length} label="Download calls" />
      </PageTools>
      <CountTabs items={tabs} value={tab} onChange={(t) => { setTab(t); setPage(1); }} label="Call status" />
      <TableWrap>
        <table className="min-w-[760px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Caller</th>
              <th>Show</th>
              <th>Received</th>
              <th>Duration</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c, i) => {
              const by = typeof c.startedBy === "object" ? c.startedBy : undefined;
              return (
                <tr key={c._id}>
                  <td>{(page - 1) * PER_PAGE + i + 1}</td>
                  <td>
                    <span className="flex items-center gap-2.5 whitespace-nowrap">
                      <ListenerAvatar name={by?.fullName ?? ""} src={by?.avatar} />
                      <span>
                        <span className="block">{by?.fullName || by?.phone || "Listener"}</span>
                        {by?.fullName && by.phone && <span className="block text-xs text-muted-foreground">{by.phone}</span>}
                      </span>
                    </span>
                  </td>
                  <td>{(typeof c.show === "object" && c.show?.name) || "—"}</td>
                  <td className="whitespace-nowrap">{tableDate(c.startedAt, c.stationTimezone || timezone)}</td>
                  <td className="tabular-nums">{c.duration ? formatDuration(c.duration) : "—"}</td>
                  <td><ToneBadge tone={STATUS[c.status]?.tone ?? "off"}>{STATUS[c.status]?.label ?? c.status}</ToneBadge></td>
                </tr>
              );
            })}
            {!rows.length && <EmptyRow colSpan={6}>{isLoading || isFetching ? "Loading calls…" : isError ? "Calls could not be loaded. Please try again." : "No calls here yet."}</EmptyRow>}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={pages} totalItems={total} itemLabel="calls" setPg={setPage} shown={rows.length} />
    </>
  );
}

function StudioCalls({ stationId }: { stationId: string }) {
  const timezone = useTimezone();
  const { activeCall, isInCall, isMuted, callDuration, waitingCalls, waitingCallsCount, acceptingId, decliningId, isEnding, toggleMute, acceptCall, switchCall, endActiveCall, declineCall } = useCallContext();
  const dispatch = useAppDispatch();
  const { isFetching } = useGetStationCallsQuery({ stationId, status: FINISHED, page: 1, limit: 1 });

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const take = (call: WaitingCallItem) => (isInCall ? switchCall : acceptCall)(callId(call), callerOf(call));
  const next = waitingCalls[0];
  const live = isInCall && activeCall;

  return (
    <>
      <PageTools>
        <GhostAction onClick={() => dispatch(callApi.util.invalidateTags(["Call"]))} disabled={isFetching}>
          <RefreshCw size={16} className={cn(isFetching && "animate-spin")} />
          Refresh
        </GhostAction>
      </PageTools>

      <div className="mb-[18px] grid items-start gap-[18px] lg:grid-cols-2">
        <Panel
          title="Live call"
          action={
            live ? (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#ef216014] px-[9px] py-[5px] text-xs font-semibold leading-[18px] text-[#cc2255] dark:bg-[#ef216033] dark:text-[#ff8fae]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-current" />
                On air
              </span>
            ) : undefined
          }
        >
          {live ? (
            <OnAirCall call={activeCall} duration={callDuration} muted={isMuted} ending={isEnding} onMute={toggleMute} onEnd={() => endActiveCall()} />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                {waitingCallsCount > 0 ? `No one is on air. ${waitingCallsCount} caller${waitingCallsCount === 1 ? " is" : "s are"} waiting.` : "No one is on air. New calls ring and show up here."}
              </p>
              {next && (
                <button type="button" onClick={() => take(next)} disabled={acceptingId === callId(next)} className={cn(BUTTON, "bg-primary text-primary-foreground")}>
                  <Spinner on={acceptingId === callId(next)}><Phone size={16} /></Spinner>
                  Connect {callerOf(next).callerName || "next caller"}
                </button>
              )}
            </div>
          )}
        </Panel>

        <Panel title={`Waiting callers · ${waitingCallsCount}`}>
          {waitingCalls.length > 0 ? (
            <ul className="-my-3 max-h-[320px] overflow-y-auto">
              {waitingCalls.map((c, i) => (
                <WaitingCaller
                  key={callId(c) || i}
                  call={c}
                  now={now}
                  onCall={isInCall}
                  accepting={acceptingId === callId(c)}
                  declining={decliningId === callId(c)}
                  onAccept={() => take(c)}
                  onDecline={() => declineCall(callId(c))}
                />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No callers are waiting.</p>
          )}
        </Panel>
      </div>

      <CallHistory stationId={stationId} timezone={timezone} />
    </>
  );
}

export default function CallsContent() {
  const stationId = useAppSelector((s) => s.auth.user?.stationId);
  if (!stationId) return <p className="border-t border-border py-16 text-center text-sm text-muted-foreground">Calls belong to a station. Sign in with a station account to see them.</p>;
  return <StudioCalls stationId={stationId} />;
}
