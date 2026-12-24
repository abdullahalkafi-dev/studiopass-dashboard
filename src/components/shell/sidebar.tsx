"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, KeyRound, Settings, X } from "lucide-react";
import { useAppSelector } from "@/store/hooks";
import { useGetMyProfileQuery } from "@/features/user/userApi";
import { Avatar } from "@/components/shared/section-header";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/access/permissions";
import { getNav, ROLE_LABEL, type NavItem } from "./nav-config";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Signed-in person plus the station details the menu depends on. */
export function useAccount(role: Role) {
  const user = useAppSelector((state) => state.auth.user) as any;
  const { data: profileData } = useGetMyProfileQuery();
  const live = (profileData?.data || user) as any;
  const embedded = typeof live?.stationId === "object" ? live?.stationId : null;
  const isStationRole = role === "station_admin" || role === "media_station" || role === "presenter";
  const rawCategory = live?.stationCategory || live?.station?.category || embedded?.category || user?.stationCategory || user?.station?.category || "radio";

  return {
    name: (live?.fullName as string) || ROLE_LABEL[role],
    // A person named after their role would otherwise show the same words twice
    roleLabel: live?.fullName === ROLE_LABEL[role] ? "" : ROLE_LABEL[role],
    stationName: isStationRole ? (live?.stationName || live?.station?.name || embedded?.name || null) : null,
    avatar: (isStationRole ? live?.stationLogo || live?.station?.logo || embedded?.logo || live?.avatar : live?.avatar) || null,
    initials:
      (live?.fullName as string | undefined)?.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase() ||
      ROLE_LABEL[role].slice(0, 2).toUpperCase(),
    station: {
      category: rawCategory === "channels" ? "channel" : rawCategory,
      channelType: live?.channelType || live?.station?.channelType || embedded?.channelType || user?.channelType || user?.station?.channelType,
    },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Settings, Change Password and Sign Out. Opened from the sidebar foot and from the top bar. */
export function AccountMenu({ title, subtitle, className, onClose, onSignOut }: { title: string; subtitle?: string; className: string; onClose: () => void; onSignOut: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("a,button")?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  const item = "flex h-10 items-center gap-3 rounded-lg px-3.5 text-sm hover:bg-tint focus-visible:bg-tint";
  return (
    <>
      <div className="fixed inset-0 z-[70]" onClick={onClose} />
      <div ref={ref} role="menu" className={cn("z-[71] grid w-60 gap-[3px] rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-[0_10px_40px_#08183330]", className)}>
        <div className="border-b border-border px-3.5 py-3">
          <strong className="block truncate text-sm">{title}</strong>
          {subtitle && <span className="block truncate text-xs text-muted-foreground">{subtitle}</span>}
        </div>
        <Link role="menuitem" href="/settings" onClick={onClose} className={item}><Settings size={19} /> Settings</Link>
        <Link role="menuitem" href="/settings?section=password" onClick={onClose} className={item}><KeyRound size={19} /> Change Password</Link>
        <button role="menuitem" type="button" onClick={onSignOut} className="flex h-10 items-center rounded-lg bg-[#174caa] px-3.5 text-sm text-white hover:bg-[#0f3e91]">Sign Out</button>
      </div>
    </>
  );
}

const isUnder = (pathname: string, href: string) => (href === "/" || href === "/presenter" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

/** Longest matching link wins, so /messages/approval-queue does not also light up All Messages. */
function activeHref(items: NavItem[], pathname: string): string | null {
  const hrefs = items.flatMap((i) => (i.children ? i.children.map((c) => c.href) : i.href ? [i.href] : []));
  return hrefs.filter((h) => isUnder(pathname, h)).sort((a, b) => b.length - a.length)[0] ?? null;
}

const ROW = "relative my-0.5 flex h-10 w-full items-center gap-2.5 whitespace-nowrap rounded-[9px] text-left transition-colors";
const BAR = "before:absolute before:left-0 before:h-6 before:w-1 before:rounded before:bg-primary before:content-['']";

export function Sidebar({ pathname, role, onNavigate, onClose, onSignOut }: { pathname: string; role: Role; onNavigate?: () => void; onClose?: () => void; onSignOut: () => void }) {
  const account = useAccount(role);
  const items = getNav(role, account.station);
  const active = activeHref(items, pathname);
  const activeGroup = items.find((i) => i.children?.some((c) => c.href === active))?.id;
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [menu, setMenu] = useState(false);
  // The group holding the current page starts open; a person can still close it
  const isOpen = (id: string) => open[id] ?? id === activeGroup;

  return (
    <aside className="flex h-full w-full flex-col border-r border-border bg-sidebar text-sidebar-foreground">
      <div className="flex h-[66px] shrink-0 items-center justify-between border-b border-dashed border-border pl-[42px] pr-3">
        <Link href={role === "presenter" ? "/presenter" : "/"} onClick={onNavigate} aria-label="StudioPass home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-light.webp" alt="StudioPass" width={94} height={44} className="h-11 w-auto dark:hidden" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-dark.webp" alt="" width={94} height={44} className="hidden h-11 w-auto dark:block" />
        </Link>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close navigation" className="grid h-10 w-10 place-items-center rounded-[9px] hover:bg-tint">
            <X size={19} />
          </button>
        )}
      </div>

      <nav aria-label="Workspace" className="min-h-0 flex-1 overflow-y-auto px-[18px] pb-3 pt-4 [scrollbar-width:thin]">
        {items.map((item) => {
          const on = item.href ? item.href === active : item.id === activeGroup;
          const rowClass = cn(ROW, "px-[15px] text-[13px]", on ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground" : "hover:bg-[#3089fb12]");
          if (item.href) {
            return (
              <Link key={item.id} href={item.href} onClick={onNavigate} aria-current={on ? "page" : undefined} className={cn(rowClass, on && cn(BAR, "shadow-[inset_3px_0_#1283bf]"))}>
                <span className="grid w-[17px] shrink-0 place-items-center">{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </Link>
            );
          }
          return (
            <div key={item.id}>
              <button type="button" aria-expanded={isOpen(item.id)} onClick={() => setOpen((o) => ({ ...o, [item.id]: !isOpen(item.id) }))} className={rowClass}>
                <span className="grid w-[17px] shrink-0 place-items-center">{item.icon}</span>
                <span className="truncate">{item.label}</span>
                <ChevronDown size={14} className={cn("ml-auto shrink-0 transition-transform", isOpen(item.id) && "rotate-180")} />
              </button>
              {isOpen(item.id) && (
                <div className="mb-1 ml-[22px] mt-[3px] border-l border-[#95abc566] pl-[7px]">
                  {item.children!.map((c) => {
                    const childOn = c.href === active;
                    return (
                      <Link
                        key={c.id}
                        href={c.href}
                        onClick={onNavigate}
                        aria-current={childOn ? "page" : undefined}
                        className={cn(ROW, "px-[11px] text-[12.5px]", childOn ? cn(BAR, "bg-sidebar-accent font-semibold text-sidebar-accent-foreground") : "hover:bg-[#3089fb12]")}
                      >
                        {c.icon && <span className="grid w-[19px] shrink-0 place-items-center">{c.icon}</span>}
                        <span className="truncate">{c.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="relative shrink-0">
        {menu && (
          <AccountMenu
            title={account.name}
            subtitle={account.stationName ? `${account.roleLabel} · ${account.stationName}` : account.roleLabel}
            className="absolute bottom-[66px] left-3"
            onClose={() => setMenu(false)}
            onSignOut={onSignOut}
          />
        )}
        <button
          type="button"
          aria-label="Account menu"
          aria-expanded={menu}
          onClick={() => setMenu((m) => !m)}
          className="flex h-[66px] w-full items-center gap-2.5 border-t border-border px-[22px] text-left hover:bg-tint"
        >
          <Avatar src={account.avatar} initials={account.initials} className="bg-[#dfe5ea] text-[#54657a] dark:bg-[#dfe5ea] dark:text-[#54657a]" size="md" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm">{account.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{account.stationName || account.roleLabel}</span>
          </span>
          <ChevronUp size={16} className={cn("shrink-0 transition-transform", menu && "rotate-180")} />
        </button>
      </div>
    </aside>
  );
}
