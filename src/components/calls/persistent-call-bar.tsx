"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, Loader2, Mic, MicOff, PhoneOff, Users } from "lucide-react";
import { ListenerAvatar } from "@/components/messages/parts";
import { useCallContext } from "@/contexts/call-context";
import { cn } from "@/lib/utils";
import { formatDuration } from "@/utils/time-utils";

const SQUARE = "grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-border hover:bg-tint";

/** Keeps the call on air in reach on every page except Calls, which has its own controls. */
export function PersistentCallBar() {
  const pathname = usePathname();
  const { isInCall, activeCall, callDuration, isMuted, isEnding, waitingCallsCount, toggleMute, endActiveCall } = useCallContext();

  if (!isInCall || !activeCall || pathname === "/calls") return null;

  const waiting = `${waitingCallsCount} waiting`;
  return (
    <div
      role="region"
      aria-label="Call on air"
      className="fixed bottom-4 left-1/2 z-[100] flex w-[calc(100%-24px)] max-w-2xl -translate-x-1/2 items-center justify-between gap-3 rounded-[15px] border border-border bg-card p-3 text-foreground shadow-2xl animate-in slide-in-from-bottom-6 duration-300 sm:gap-4"
    >
      <div className="flex min-w-0 items-center gap-3">
        <ListenerAvatar name={activeCall.callerName} src={activeCall.callerAvatar} className="h-11 w-11 max-sm:hidden" />
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-semibold text-[#cc2255] dark:text-[#ff8fae]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-current" />
              On air
            </span>
            <span className="tabular-nums">{formatDuration(callDuration)}</span>
          </p>
          <p className="truncate text-sm font-semibold">{activeCall.callerName || "Listener"}</p>
          {activeCall.callerPhone && <p className="truncate text-xs text-muted-foreground">{activeCall.callerPhone}</p>}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {waitingCallsCount > 0 && (
          <Link href="/calls" title="Open the waiting callers" className="inline-flex h-10 items-center gap-2 rounded-lg px-2.5 text-[13px] font-medium text-link hover:bg-tint max-sm:hidden">
            <Users size={16} />
            {waiting}
          </Link>
        )}
        <button
          type="button"
          onClick={toggleMute}
          aria-pressed={isMuted}
          aria-label={isMuted ? "Unmute microphone" : "Mute microphone"}
          title={isMuted ? "Unmute microphone" : "Mute microphone"}
          className={cn(SQUARE, isMuted && "border-current text-[#b86800] dark:text-[#ffc566]")}
        >
          {isMuted ? <MicOff size={18} /> : <Mic size={18} />}
        </button>
        <button type="button" onClick={() => endActiveCall()} disabled={isEnding} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#c23350] px-3.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-45">
          {isEnding ? <Loader2 size={16} className="animate-spin" /> : <PhoneOff size={16} />}
          End<span className="-ml-1 max-sm:hidden">call</span>
        </button>
        <Link href="/calls" aria-label={waitingCallsCount > 0 ? `Open Calls, ${waiting}` : "Open Calls"} title="Open Calls" className={cn(SQUARE, "text-link")}>
          <ExternalLink size={18} />
        </Link>
      </div>
    </div>
  );
}
