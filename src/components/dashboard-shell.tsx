"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CircleUserRound, Menu, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import NotificationPanel from "./notifications/notification-panel";
import { RoleProvider } from "@/contexts/role-context";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout } from "@/features/auth/authSlice";
import { useLogoutMutation } from "@/features/auth/authApi";
import { useSocket } from "@/hooks/use-socket";
import { getRoleHomePath } from "@/lib/role-home";
import { ConnectionBanner } from "@/components/shared/connection-banner";
import { DashboardErrorBoundary } from "@/components/dashboard-error-boundary";
import { PageFrame } from "@/components/va/page-frame";
import { AccountMenu, Sidebar, useAccount } from "@/components/shell/sidebar";
import { canOpen, describePage, isOverview } from "@/components/shell/nav-config";
import type { Role } from "@/lib/access/permissions";

const SIDEBAR_KEY = "sp-sidebar-hidden";
const TOP_BUTTON = "grid h-11 w-11 shrink-0 place-items-center rounded-[9px] border border-border hover:bg-[#3085ed1a] min-[851px]:h-[38px] min-[851px]:w-[38px]";
const noop = () => () => {};

function TopBar({ role, onToggleNav, onSignOut }: { role: Role; onToggleNav: () => void; onSignOut: () => void }) {
  const account = useAccount(role);
  const { resolvedTheme, setTheme } = useTheme();
  // The saved theme is only known in the browser; until then draw the light icon the server drew
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const dark = mounted && resolvedTheme === "dark";
  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);

  return (
    <header className="relative z-20 flex h-[66px] shrink-0 items-center gap-3.5 border-b border-border bg-card px-4 text-foreground min-[851px]:px-8">
      <button type="button" onClick={onToggleNav} aria-label="Show or hide the menu" title="Show or hide the menu" className={`${TOP_BUTTON} mr-auto`}>
        <Menu size={19} />
      </button>
      <NotificationPanel />
      <button
        type="button"
        onClick={() => setTheme(dark ? "light" : "dark")}
        aria-label={dark ? "Use light theme" : "Use dark theme"}
        title={dark ? "Light theme" : "Dark theme"}
        className={TOP_BUTTON}
      >
        {dark ? <Sun size={19} /> : <Moon size={19} />}
      </button>
      <div className="relative">
        <button type="button" onClick={() => setMenu((m) => !m)} aria-label="Account" title="Account" aria-expanded={menu} className={TOP_BUTTON}>
          <CircleUserRound size={19} />
        </button>
        {menu && (
          <AccountMenu
            title={account.name}
            subtitle={account.stationName ? `${account.roleLabel} · ${account.stationName}` : account.roleLabel}
            className="absolute right-0 top-[calc(100%+8px)]"
            onClose={closeMenu}
            onSignOut={onSignOut}
          />
        )}
      </div>
    </header>
  );
}

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const role = useAppSelector((state) => (state.auth.user?.role ?? "super_admin") as Role);
  const refreshToken = useAppSelector((state) => state.auth.refreshToken);
  const [logoutSession] = useLogoutMutation();
  const [drawer, setDrawer] = useState(false);
  const [hidden, setHidden] = useState(() => typeof window !== "undefined" && window.localStorage.getItem(SIDEBAR_KEY) === "1");

  // Real-time updates
  useSocket();

  const allowed = canOpen(pathname, role);
  const roleHome = getRoleHomePath(role);
  const { title, crumbs } = describePage(pathname, role);

  useEffect(() => {
    // A presenter goes to My Show, never to the studio home
    if (!allowed) router.replace(roleHome);
  }, [allowed, router, roleHome]);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawer]);

  const signOut = async () => {
    try {
      await logoutSession(refreshToken ? { refreshToken } : undefined).unwrap();
    } catch {
      // The local session is cleared either way
    }
    dispatch(logout());
    router.push("/login");
  };

  const toggleNav = () => {
    if (window.matchMedia("(max-width: 850px)").matches) {
      setDrawer((d) => !d);
      return;
    }
    setHidden((h) => {
      window.localStorage.setItem(SIDEBAR_KEY, h ? "0" : "1");
      return !h;
    });
  };

  if (!allowed) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <div className="space-y-2 text-center">
          <h2 className="text-[17px] font-semibold">You can&apos;t open this page</h2>
          <p className="text-sm text-muted-foreground">Your account doesn&apos;t have access to it. Taking you back.</p>
        </div>
      </div>
    );
  }

  return (
    <RoleProvider>
      <div className="flex h-dvh overflow-hidden bg-background">
        {!hidden && (
          <div className="hidden h-full w-[272px] shrink-0 min-[851px]:block">
            <Sidebar pathname={pathname} role={role} onSignOut={signOut} />
          </div>
        )}

        {drawer && (
          <div className="fixed inset-0 z-50 min-[851px]:hidden">
            <button type="button" aria-label="Close navigation" className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
            <div className="absolute inset-y-0 left-0 w-[272px] max-w-[90vw] animate-in slide-in-from-left duration-200">
              <Sidebar pathname={pathname} role={role} onSignOut={signOut} onNavigate={() => setDrawer(false)} onClose={() => setDrawer(false)} />
            </div>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <ConnectionBanner />
          <TopBar role={role} onToggleNav={toggleNav} onSignOut={signOut} />
          <main data-flat={!isOverview(pathname)} className="va-main min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 pb-7 pt-6 min-[851px]:px-8 min-[851px]:pb-9 min-[851px]:pt-[33px]">
            {/* Keyed by route: a title or an error from one page must not stay after moving to another */}
            <PageFrame key={pathname} title={title} crumbs={crumbs}>
              <DashboardErrorBoundary>{children}</DashboardErrorBoundary>
            </PageFrame>
          </main>
        </div>
      </div>
    </RoleProvider>
  );
}
