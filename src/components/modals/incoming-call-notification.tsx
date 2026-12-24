"use client";

import { useEffect, useState } from "react";
import { ArrowRightLeft, Loader2, Phone, PhoneOff, X } from "lucide-react";
import { ListenerAvatar } from "@/components/messages/parts";
import { cn } from "@/lib/utils";

export interface IncomingCallData {
  callId: string;
  callerName: string;
  callerPhone?: string;
  callerAvatar?: string;
  showName?: string;
  arrivedAt: number; // Date.now() when the notification was triggered
}

interface IncomingCallNotificationProps {
  /** Queue of pending notifications to show. Parent manages this array. */
  calls: IncomingCallData[];
  /** Whether operator is currently on a live call */
  isOnCall?: boolean;
  /** Called when operator accepts (callId) */
  onAccept: (callId: string) => void;
  /** Called when operator declines (callId) */
  onDecline: (callId: string) => void;
  /** Called when operator dismisses without acting */
  onDismiss: (callId: string) => void;
}

const waited = (since: number) => {
  const s = Math.max(0, Math.floor((Date.now() - since) / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
};

const BUTTON = "inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-sm disabled:cursor-default disabled:opacity-45";

function CallCard({ call, isOnCall, onAccept, onDecline, onDismiss }: { call: IncomingCallData; isOnCall?: boolean; onAccept: (id: string) => void; onDecline: (id: string) => void; onDismiss: (id: string) => void }) {
  const [waiting, setWaiting] = useState(() => waited(call.arrivedAt));
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setWaiting(waited(call.arrivedAt)), 1000);
    return () => clearInterval(timer);
  }, [call.arrivedAt]);

  return (
    <div className="w-80 max-w-full rounded-[15px] border border-border bg-card p-4 text-foreground shadow-2xl animate-in slide-in-from-right-8 fade-in-0 duration-300">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-link">
          <span className="h-2 w-2 animate-pulse rounded-full bg-current" />
          {isOnCall ? "Another caller is waiting" : "Incoming call"}
        </span>
        <button type="button" onClick={() => onDismiss(call.callId)} aria-label="Hide this call" title="Hide this call" className="-mr-2 grid h-[33px] w-[33px] shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-tint">
          <X size={16} />
        </button>
      </div>

      <div className="mb-3.5 flex items-center gap-3">
        <ListenerAvatar name={call.callerName} src={call.callerAvatar} className="h-11 w-11" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{call.callerName}</p>
          {call.callerPhone && <p className="truncate text-xs text-muted-foreground">{call.callerPhone}</p>}
          {call.showName && <p className="truncate text-xs text-muted-foreground">{call.showName}</p>}
        </div>
        <span className="shrink-0 self-start text-xs tabular-nums text-muted-foreground">{waiting}</span>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          disabled={!!busy}
          title={isOnCall ? "Switch to this caller. The current call ends." : "Accept and connect now"}
          onClick={() => {
            setBusy("accept");
            onAccept(call.callId);
          }}
          className={cn(BUTTON, "bg-primary font-semibold text-primary-foreground hover:brightness-110")}
        >
          {busy === "accept" ? <Loader2 size={16} className="animate-spin" /> : isOnCall ? <ArrowRightLeft size={16} /> : <Phone size={16} />}
          {isOnCall ? "Switch" : "Accept"}
        </button>
        <button
          type="button"
          disabled={!!busy}
          title="Decline and refund the caller"
          onClick={() => {
            setBusy("decline");
            onDecline(call.callId);
          }}
          className={cn(BUTTON, "border border-border text-danger-ink hover:bg-tint")}
        >
          {busy === "decline" ? <Loader2 size={16} className="animate-spin" /> : <PhoneOff size={16} />}
          Decline
        </button>
      </div>
    </div>
  );
}

export function IncomingCallNotification({ calls, isOnCall, onAccept, onDecline, onDismiss }: IncomingCallNotificationProps) {
  if (calls.length === 0) return null;
  const more = calls.length - 3;

  return (
    <div role="region" aria-label="Incoming calls" className="fixed bottom-4 right-4 z-[200] flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2 sm:bottom-6 sm:right-6">
      {calls.slice(0, 3).map((call) => (
        <CallCard key={call.callId} call={call} isOnCall={isOnCall} onAccept={onAccept} onDecline={onDecline} onDismiss={onDismiss} />
      ))}
      {more > 0 && <p className="w-80 max-w-full rounded-lg border border-border bg-card px-3 py-2 text-center text-xs text-muted-foreground">{more} more waiting. Open Calls to see everyone.</p>}
    </div>
  );
}
