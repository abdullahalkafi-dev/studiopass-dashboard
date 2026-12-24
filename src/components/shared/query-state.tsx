"use client";

import type { ReactNode } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { Notice, NOTICE_BUTTON } from "@/components/shared/notice";
import { Skeleton } from "@/components/ui/skeleton";

interface QueryStateProps {
  /** First load, nothing to show yet (RTK Query `isLoading`) */
  isLoading: boolean;
  /** The request failed (RTK Query `isError`) */
  isError: boolean;
  /** Whether there is data to show, even stale data */
  hasData: boolean;
  /** Called by the Retry button (RTK Query `refetch`) */
  onRetry?: () => void;
  /** Shown while loading; default is a few grey lines */
  skeleton?: ReactNode;
  /** Message shown in the error card */
  errorMessage?: string;
  children: ReactNode;
}

/**
 * Decides between skeleton, error and content so a screen never shows an empty table for a failed request.
 * Data that is already on screen always wins: a failed refresh keeps it and adds a small notice instead.
 */
export function QueryState({
  isLoading,
  isError,
  hasData,
  onRetry,
  skeleton,
  errorMessage = "We couldn't load this. Check your connection and try again.",
  children,
}: QueryStateProps) {
  if (hasData) {
    return (
      <>
        {isError && (
          <div role="status" className="mb-3 flex items-center gap-2.5 rounded-lg bg-[#ffedcc] px-3.5 py-2.5 text-[13px] text-[#854608]">
            <TriangleAlert size={17} className="shrink-0" />
            <span className="flex-1">Couldn&apos;t refresh. Showing the last loaded data.</span>
            {onRetry && (
              <button type="button" onClick={onRetry} className="font-semibold underline underline-offset-2">
                Try again
              </button>
            )}
          </div>
        )}
        {children}
      </>
    );
  }

  if (isLoading) {
    return (
      <>
        {skeleton ?? (
          <div className="space-y-3" role="status" aria-label="Loading">
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}
      </>
    );
  }

  if (isError) {
    return (
      <Notice message={errorMessage}>
        {onRetry && (
          <button type="button" onClick={onRetry} className={NOTICE_BUTTON.main}>
            <RefreshCw size={17} />
            Try again
          </button>
        )}
      </Notice>
    );
  }

  return <>{children}</>;
}
