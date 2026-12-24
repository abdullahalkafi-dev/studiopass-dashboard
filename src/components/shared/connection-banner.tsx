"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { WifiOff } from "lucide-react";
import { useSocketStatus } from "@/hooks/use-socket";

/**
 * Tells the operator when live data may be out of date.
 *
 * Without it a studio screen whose connection dropped keeps showing the last messages and call queue as if
 * nothing happened, which for a live broadcast is the worst failure: nobody knows a message is missing.
 * The socket must be down for a few seconds before this appears, so a quick reconnect shows nothing.
 */
export function ConnectionBanner() {
  const browserOnline = useSyncExternalStore(watchOnline, () => navigator.onLine, () => true);
  const connected = useSocketStatus() === "connected";
  if (!browserOnline) return <Banner>You are offline. What you see may be out of date.</Banner>;
  return connected ? null : <SocketDown />;
}

function watchOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** Mounted while the socket is down, so its timer starts again on every disconnect. */
function SocketDown() {
  const [longEnough, setLongEnough] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLongEnough(true), 8000);
    return () => clearTimeout(timer);
  }, []);
  return longEnough ? <Banner>Live updates are disconnected. Reconnecting… New messages and calls may not appear until it is back.</Banner> : null;
}

function Banner({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="flex items-center justify-center gap-2.5 bg-[#c23350] px-4 py-2 text-[13px] font-medium text-white">
      <WifiOff size={17} className="shrink-0" />
      <span>{children}</span>
    </div>
  );
}
