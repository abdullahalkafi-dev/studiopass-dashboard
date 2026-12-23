"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";

/**
 * Page title block used by every workspace page: title and breadcrumb on the left, the page's own
 * compact toolbar on the right. The shell renders it; a page only adds its tools with <PageTools>
 * and, when the route name is not enough, its own title with <PageHeading>.
 */
export interface Crumb {
  label: string;
  href?: string;
}

interface Heading {
  title?: string;
  crumbs?: Crumb[];
  note?: string;
}

interface FrameContextValue {
  toolsNode: HTMLElement | null;
  setHeading: (h: Heading | null) => void;
}

const FrameContext = createContext<FrameContextValue>({ toolsNode: null, setHeading: () => {} });

export function PageFrame({ title, crumbs, children }: { title: string; crumbs: Crumb[]; children: ReactNode }) {
  const [toolsNode, setToolsNode] = useState<HTMLElement | null>(null);
  const [heading, setHeading] = useState<Heading | null>(null);
  const value = useMemo(() => ({ toolsNode, setHeading }), [toolsNode]);
  const shownTitle = heading?.title ?? title;
  const shownCrumbs = heading?.crumbs ?? crumbs;

  return (
    <FrameContext.Provider value={value}>
      <div className="mb-[18px] flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[22px] font-[650] leading-[31px] tracking-[-0.7px] text-foreground sm:text-[25px]">{shownTitle}</h1>
          <p className="mt-[7px] flex flex-wrap items-center text-[13.33px] leading-5 text-muted-foreground">
            {shownCrumbs.map((c, i) => (
              <span key={`${c.label}-${i}`} className="inline-flex items-center">
                {i > 0 && <span className="mx-3" aria-hidden="true">/</span>}
                {c.href && i < shownCrumbs.length - 1 ? (
                  <Link href={c.href} className="hover:text-foreground">{c.label}</Link>
                ) : (
                  <span>{c.label}</span>
                )}
              </span>
            ))}
            {heading?.note && (
              <span className="inline-flex items-center">
                <span className="mx-3" aria-hidden="true">·</span>
                {heading.note}
              </span>
            )}
          </p>
        </div>
        <div ref={setToolsNode} className="flex max-w-full flex-wrap items-center gap-[9px] empty:hidden max-sm:w-full" />
      </div>
      {children}
    </FrameContext.Provider>
  );
}

/** Puts a page's search, filter, download and main action into the title row. */
export function PageTools({ children }: { children: ReactNode }) {
  const { toolsNode } = useContext(FrameContext);
  return toolsNode ? createPortal(children, toolsNode) : null;
}

/** Overrides the route's default title or breadcrumb (detail pages, station name, time zone note). */
export function PageHeading({ title, crumbs, note }: Heading) {
  const { setHeading } = useContext(FrameContext);
  const key = JSON.stringify([title, crumbs, note]);
  useEffect(() => {
    const [t, c, n] = JSON.parse(key) as [string | undefined, Crumb[] | undefined, string | undefined];
    setHeading({ title: t ?? undefined, crumbs: c ?? undefined, note: n ?? undefined });
    return () => setHeading(null);
  }, [key, setHeading]);
  return null;
}
