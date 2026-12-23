"use client";

interface TablePaginationProps {
  pg: number;
  totalPages: number;
  totalItems: number;
  itemLabel: string;
  setPg: (fn: (p: number) => number) => void;
  /** Rows on this page; shows "Showing 10 of 33" when given */
  shown?: number;
}

const BTN = "h-10 rounded-lg px-3.5 text-sm text-muted-foreground hover:bg-tint hover:text-foreground disabled:cursor-default disabled:bg-transparent disabled:text-muted-foreground disabled:opacity-45";

export function TablePagination({ pg, totalPages, totalItems, itemLabel, setPg, shown }: TablePaginationProps) {
  const pages = Math.max(1, totalPages);
  return (
    <nav aria-label={`${itemLabel} pages`} className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-[9px] text-sm text-muted-foreground max-sm:px-1">
      <span>
        {shown !== undefined ? `Showing ${shown.toLocaleString("en-US")} of ${totalItems.toLocaleString("en-US")}` : `${totalItems.toLocaleString("en-US")} ${itemLabel}`}
        <span className="mx-3" aria-hidden="true">·</span>
        Page {Math.min(pg, pages)} of {pages}
      </span>
      <span className="flex items-center gap-2.5">
        {pages > 5 && (
          <button type="button" onClick={() => setPg(() => 1)} disabled={pg <= 1} className={`${BTN} max-sm:hidden`}>First</button>
        )}
        <button type="button" onClick={() => setPg((p) => Math.max(1, p - 1))} disabled={pg <= 1} className={BTN}>Previous</button>
        <button type="button" onClick={() => setPg((p) => Math.min(pages, p + 1))} disabled={pg >= pages} className={BTN}>Next</button>
        {pages > 5 && (
          <button type="button" onClick={() => setPg(() => pages)} disabled={pg >= pages} className={`${BTN} max-sm:hidden`}>Last</button>
        )}
      </span>
    </nav>
  );
}
