"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DialogCancel, DialogConfirm } from "@/components/va/dialog";
import { WARNING_DURATION_MS } from "@/hooks/use-inactivity-timer";
import { cn } from "@/lib/utils";

interface SessionTimeoutModalProps {
  open: boolean;
  onStaySignedIn: () => void;
  onLogout: () => void;
}

const TOTAL = Math.round(WARNING_DURATION_MS / 1000);
const RADIUS = 34;
const CIRCLE = 2 * Math.PI * RADIUS;

/** Only the two buttons answer it: Escape and a click outside do nothing. */
export function SessionTimeoutModal({ open, onStaySignedIn, onLogout }: SessionTimeoutModalProps) {
  return (
    <Dialog open={open} disablePointerDismissal onOpenChange={(_open, details) => details?.cancel?.()}>
      {open && (
        <DialogContent
          showCloseButton={false}
          data-va-dialog=""
          className="z-[80] max-w-[calc(100%-1.5rem)] gap-0 rounded-lg border border-border bg-card p-0 px-[13px] text-foreground shadow-2xl ring-0 sm:max-w-[430px] sm:px-[25px]"
        >
          <Countdown onStaySignedIn={onStaySignedIn} onLogout={onLogout} />
        </DialogContent>
      )}
    </Dialog>
  );
}

function Countdown({ onStaySignedIn, onLogout }: Omit<SessionTimeoutModalProps, "open">) {
  const [left, setLeft] = useState(TOTAL);
  const logoutRef = useRef(onLogout);
  useEffect(() => {
    logoutRef.current = onLogout;
  });

  useEffect(() => {
    // Counted from a fixed end time, because browsers slow timers down in a background tab
    const end = Date.now() + TOTAL * 1000;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0) {
        clearInterval(timer);
        logoutRef.current();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const urgent = left <= 10;
  return (
    <>
      <DialogTitle className="border-b border-border py-[18px] text-xl font-semibold leading-[30px] tracking-[-0.25px]">You will be signed out soon</DialogTitle>
      <div className="flex items-center gap-5 py-[22px]">
        <div className="relative grid shrink-0 place-items-center" aria-hidden="true">
          <svg width="80" height="80" className="-rotate-90">
            <circle cx="40" cy="40" r={RADIUS} fill="none" strokeWidth="5" className="stroke-border" />
            <circle
              cx="40"
              cy="40"
              r={RADIUS}
              fill="none"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={CIRCLE}
              strokeDashoffset={CIRCLE * (1 - left / TOTAL)}
              className={cn("transition-all duration-1000", urgent ? "stroke-danger-ink" : "stroke-ring")}
            />
          </svg>
          <span className={cn("absolute text-xl font-semibold tabular-nums", urgent && "text-danger-ink")}>{left}</span>
        </div>
        <DialogDescription className="text-sm leading-normal text-muted-foreground">
          You haven&apos;t used StudioPass for a while. You will be signed out in {left} second{left === 1 ? "" : "s"}. Do you want to stay signed in?
        </DialogDescription>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border py-[13px]">
        <DialogCancel onClick={onLogout}>Sign out</DialogCancel>
        <DialogConfirm onClick={onStaySignedIn}>Stay signed in</DialogConfirm>
      </div>
    </>
  );
}
