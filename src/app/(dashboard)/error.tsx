"use client";

import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { Notice, NOTICE_BUTTON } from "@/components/shared/notice";

// Catches an error while a dashboard page renders; the sidebar and header stay usable
export default function DashboardPageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Dashboard page error]", error);
  }, [error]);

  return (
    <Notice title="This page could not be shown" message="Something went wrong. You can try again, or use the menu to go somewhere else.">
      <button type="button" onClick={reset} className={NOTICE_BUTTON.main}>
        <RefreshCw size={17} />
        Try again
      </button>
    </Notice>
  );
}
