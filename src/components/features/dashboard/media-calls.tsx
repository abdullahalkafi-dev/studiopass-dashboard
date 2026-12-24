"use client";

import { Mic, MicOff, PhoneOff } from "lucide-react";
import { toast } from "sonner";
import { ListenerAvatar } from "@/components/messages/parts";
import { IconAction, Panel, ToneBadge } from "@/components/va/pieces";
import type { useCallContext } from "@/contexts/call-context";
import { formatDuration } from "@/utils/time-utils";
import { PanelLink, PanelNote } from "./parts";

export interface Caller {
  _id?: string;
  id?: string;
  callId?: string;
  callerName?: string;
  callerPhone?: string;
  callerAvatar?: string | null;
  startedBy?: { _id?: string; fullName?: string; phone?: string; avatar?: string } | string;
  startedAt?: string;
  waitStartedAt?: string;
  answeredAt?: string;
  showName?: string;
  status?: string;
  handledBy?: { _id?: string } | string;
}

const person = (c: Caller) => (typeof c.startedBy === "object" ? c.startedBy : undefined);
const idOfCall = (c: Caller) => c._id || c.callId || c.id || "";
const since = (iso: string | undefined, now: number) => (iso ? Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000)) : 0);
const waited = (s: number) => (s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`);

const BUTTON = "inline-flex h-[33px] shrink-0 items-center gap-2 rounded-lg px-3 text-[13px] font-semibold disabled:cursor-default disabled:opacity-45";

/** The caller on air, and everyone waiting for their turn. */
export function MediaCalls({
  call,
  active,
  waiting,
  showName,
  onShow,
  now,
  className,
}: {
  call: ReturnType<typeof useCallContext>;
  active: Caller | null;
  waiting: Caller[];
  showName?: string;
  onShow: boolean;
  now: number;
  className?: string;
}) {
  const connected = Boolean(call?.activeCall && call?.isInCall);

  const accept = async (caller: Caller) => {
    try {
      await call?.acceptCall(idOfCall(caller), {
        callerName: caller.callerName || person(caller)?.fullName || "Listener",
        callerPhone: caller.callerPhone || person(caller)?.phone || "",
        callerAvatar: caller.callerAvatar || person(caller)?.avatar || "",
        showName: showName || caller.showName || "Live Show",
      });
    } catch (err) {
      const e = err as { data?: { message?: string }; message?: string };
      toast.error(e?.data?.message || e?.message || "The call could not be connected.");
    }
  };

  const activeName = active ? active.callerName || person(active)?.fullName || "Live caller" : "";
  // The call id is sent, so a call can still be ended after the page was reloaded
  const endActive = () => {
    const id = active?.callId || active?._id || active?.id;
    if (id) void call?.endActiveCall(id);
  };

  return (
    <Panel className={className} title="Live calls and queue" action={<PanelLink href="/calls">Full console</PanelLink>}>
      {active ? (
        <div className="rounded-[10px] border border-[#19996755] bg-[#19996712] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <ListenerAvatar name={activeName} src={active.callerAvatar} className="h-11 w-11" />
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  <span className="truncate">{activeName}</span>
                  <ToneBadge tone={connected ? "ok" : "wait"}>{connected ? "On speaker" : "Audio not connected"}</ToneBadge>
                </p>
                <p className="text-[13px] tabular-nums text-muted-foreground">{active.callerPhone || person(active)?.phone || "Private number"}</p>
              </div>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <p className="pr-1 text-right text-sm font-semibold tabular-nums">
                {formatDuration(call?.isInCall ? call.callDuration : since(active.answeredAt || active.startedAt, now))}
                <span className="block text-xs font-normal text-muted-foreground">{connected ? "Connected" : "Open on server"}</span>
              </p>
              {call?.toggleMute && <IconAction label={call.isMuted ? "Unmute microphone" : "Mute microphone"} icon={call.isMuted ? <MicOff size={17} /> : <Mic size={17} />} onClick={() => void call.toggleMute()} />}
              <button type="button" onClick={endActive} disabled={call?.isEnding} className={`${BUTTON} bg-[#c22c48] text-white hover:brightness-110`}>
                <PhoneOff size={15} />
                {call?.isEnding ? "Ending…" : "Cut call"}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <PanelNote title="No caller is on air">
          {!onShow ? "Calls come in while a show is on air." : waiting.length > 0 ? "Callers are waiting. Accept one below to put them on air." : "The lines are open for listeners."}
        </PanelNote>
      )}

      <h3 className="mb-2 mt-5 text-sm font-semibold">Waiting queue · {waiting.length}</h3>
      {waiting.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border py-5 text-center text-[13px] text-muted-foreground">No listeners are waiting.</p>
      ) : (
        <ul className="max-h-[320px] space-y-2 overflow-y-auto">
          {waiting.map((c, i) => {
            const id = idOfCall(c);
            const name = c.callerName || person(c)?.fullName || `Caller ${i + 1}`;
            const accepting = call?.acceptingId === id;
            return (
              <li key={id || i} className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border p-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <ListenerAvatar name={name} src={c.callerAvatar || person(c)?.avatar} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{name}</p>
                    <p className="truncate text-xs tabular-nums text-muted-foreground">{c.callerPhone || person(c)?.phone || "Incoming line"}</p>
                  </div>
                </div>
                <div className="ml-auto flex items-center gap-2">
                  <span className="text-xs tabular-nums text-muted-foreground" title="Time waiting">{waited(since(c.waitStartedAt || c.startedAt, now))}</span>
                  <button type="button" onClick={() => void accept(c)} disabled={accepting} className={`${BUTTON} bg-primary text-primary-foreground hover:brightness-110`}>
                    {accepting ? "Connecting…" : call?.isInCall ? "Switch to air" : "Accept"}
                  </button>
                  {/* Only ever declines this waiting caller, never the one on air */}
                  <IconAction danger label={`Decline ${name}`} icon={<PhoneOff size={16} />} disabled={call?.decliningId === id || accepting} onClick={() => void call?.declineCall(id)} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
