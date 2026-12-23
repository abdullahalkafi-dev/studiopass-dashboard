import {
  LayoutDashboard, Users, CreditCard, FileText, Radio, Tv, MessageCircle, CircleUserRound,
  ChartColumn, Settings, Phone, Code, Trophy, Headphones, Blocks, Landmark, Mic, Star, ShieldCheck,
} from "lucide-react";
import type { ReactNode } from "react";
import type { Role } from "@/lib/access/permissions";
import type { Crumb } from "@/components/va/page-frame";

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: "Super Admin",
  partner_admin: "Partner Admin",
  station_admin: "Station Admin",
  media_station: "Media Station",
  presenter: "Presenter",
  customer_care: "Customer Care",
};

export interface NavChild {
  id: string;
  label: string;
  href: string;
  icon?: ReactNode;
  roles?: Role[];
}

export interface NavItem {
  id: string;
  label: string;
  icon: ReactNode;
  href?: string;
  roles?: Role[];
  children?: NavChild[];
}

const ADMINS: Role[] = ["super_admin", "partner_admin", "station_admin"];
const TOP_ADMINS: Role[] = ["super_admin", "partner_admin"];
const ic = 17;

/** Super Admin, Partner Admin, Station Admin and Customer Care share this menu; each sees only their items. */
const ADMIN_NAV: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard size={ic} />, href: "/" },
  { id: "support-tickets", label: "Support Tickets", icon: <Headphones size={ic} />, href: "/support", roles: ["customer_care"] },
  { id: "listener-statement", label: "Listener Statement", icon: <FileText size={ic} />, href: "/listener-statement", roles: ADMINS },
  { id: "mobile-money", label: "Mobile Money", icon: <CreditCard size={ic} />, href: "/mobile-money", roles: TOP_ADMINS },
  { id: "channels", label: "Channels", icon: <Blocks size={ic} />, href: "/station-management/channels", roles: TOP_ADMINS },
  {
    id: "campaigns", label: "Campaigns", icon: <Trophy size={ic} />, roles: ADMINS,
    children: [
      { id: "status-posts", label: "Status Posts", href: "/campaigns/status-posts" },
      { id: "status-performance", label: "Status Performance", href: "/campaigns/status-performance" },
      { id: "polls", label: "Polls", href: "/campaigns/polls" },
      { id: "channel-polls", label: "Channel Polls", href: "/channels/polls", roles: ["station_admin"] },
      { id: "challenges", label: "Challenges", href: "/channels/challenges" },
    ],
  },
  {
    id: "messages", label: "Messages", icon: <MessageCircle size={ic} />, roles: ADMINS,
    children: [
      { id: "messages-all", label: "All Messages", href: "/messages" },
      { id: "approval-queue", label: "Approval Queue", href: "/messages/approval-queue", roles: ["station_admin"] },
      { id: "message-templates", label: "Message Templates", href: "/message-templates", roles: ["station_admin"] },
    ],
  },
  { id: "crm", label: "CRM", icon: <CircleUserRound size={ic} />, href: "/crm", roles: ADMINS },
  {
    id: "finance", label: "Finance", icon: <Landmark size={ic} />, roles: TOP_ADMINS,
    children: [
      { id: "disbursements", label: "Disbursements", href: "/disbursements" },
      { id: "billing", label: "Manage Billing", href: "/billing", roles: ["super_admin"] },
    ],
  },
  { id: "station-api", label: "Station API", icon: <Code size={ic} />, href: "/station-api", roles: ["station_admin"] },
  {
    id: "station-management", label: "Station Management", icon: <Radio size={ic} />, roles: ADMINS,
    children: [
      { id: "users", label: "Users", href: "/users", icon: <Users size={ic} /> },
      { id: "radio-stations", label: "Radio Stations", href: "/station-management/radio", icon: <Radio size={ic} />, roles: TOP_ADMINS },
      { id: "tv-stations", label: "TV Stations", href: "/station-management/tv", icon: <Tv size={ic} />, roles: TOP_ADMINS },
      { id: "shows", label: "Shows", href: "/station-management/shows", icon: <Mic size={ic} /> },
    ],
  },
  { id: "reports", label: "Reports", icon: <ChartColumn size={ic} />, href: "/reports", roles: ADMINS },
  { id: "settings", label: "Settings", icon: <Settings size={ic} />, href: "/settings" },
];

const MEDIA_STATION_NAV: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard size={ic} />, href: "/" },
  { id: "messages", label: "All Messages", icon: <MessageCircle size={ic} />, href: "/messages" },
  { id: "approval-queue", label: "Approval Queue", icon: <ShieldCheck size={ic} />, href: "/messages/approval-queue" },
  { id: "calls", label: "Calls", icon: <Phone size={ic} />, href: "/calls" },
  { id: "shows", label: "Shows", icon: <Radio size={ic} />, href: "/station-management/shows" },
  { id: "polls", label: "Polls", icon: <Trophy size={ic} />, href: "/campaigns/polls" },
  { id: "top-fans", label: "Top Fans", icon: <Star size={ic} />, href: "/top-fans" },
  { id: "settings", label: "Settings", icon: <Settings size={ic} />, href: "/settings" },
];

const PRESENTER_NAV: NavItem[] = [
  { id: "my-show", label: "My Show", icon: <Radio size={ic} />, href: "/presenter" },
  { id: "listener-statements", label: "Listener Statement", icon: <FileText size={ic} />, href: "/presenter/listener-statements" },
  { id: "messages", label: "Messages", icon: <MessageCircle size={ic} />, href: "/presenter/messages" },
  { id: "settings", label: "Settings", icon: <Settings size={ic} />, href: "/settings" },
];

export interface StationKind {
  category: "radio" | "tv" | "channel" | string;
  channelType?: string;
}

/** Menu for this person. Rules match what each role could open before the VA4 redesign. */
export function getNav(role: Role, station: StationKind): NavItem[] {
  const isChannel = station.category === "channel";
  const isTv = station.category === "tv";
  const { channelType } = station;
  const isTop = role === "super_admin" || role === "partner_admin";
  const source = role === "media_station" ? MEDIA_STATION_NAV : role === "presenter" ? PRESENTER_NAV : ADMIN_NAV;

  const allowed = (id: string): boolean => {
    switch (id) {
      case "challenges":
        // Station side: only channels whose type is "challenges"
        return isTop || (isChannel && (!channelType || channelType === "challenges"));
      case "channel-polls":
        return isChannel && channelType === "polls";
      case "polls":
        if (role === "media_station") return !(isChannel && channelType === "polls");
        return !isChannel || isTop;
      case "messages":
        return !(isChannel && (channelType === "polls" || channelType === "challenges"));
      case "approval-queue":
      case "station-api":
        return isTv;
      case "message-templates":
        return !isChannel;
      case "users":
      case "shows":
        // Channel admins have no presenters, media desks or shows to manage
        return !(isChannel && role === "station_admin");
      default:
        return true;
    }
  };

  return source
    .filter((item) => (!item.roles || item.roles.includes(role)) && allowed(item.id))
    .map((item) => ({
      ...item,
      children: item.children?.filter((c) => (!c.roles || c.roles.includes(role)) && allowed(c.id)),
    }))
    .filter((item) => !item.children || item.children.length > 0);
}

/* ── Who may open which page ─────────────────────────────────────────────── */
/** First matching prefix wins, so longer paths come first. The server checks every request again. */
const ROUTE_ROLES: [string, Role[]][] = [
  ["/users/partner-admins", ["super_admin"]],
  ["/users/station-admins", TOP_ADMINS],
  ["/users/customer-care", TOP_ADMINS],
  ["/users", ADMINS],
  ["/support", ["customer_care"]],
  ["/mobile-money", TOP_ADMINS],
  ["/listener-statement", ADMINS],
  ["/campaigns", ADMINS],
  ["/channels/challenges", ADMINS],
  ["/channels/polls", ADMINS],
  ["/station-management/radio", TOP_ADMINS],
  ["/station-management/tv", TOP_ADMINS],
  ["/station-management/channels", TOP_ADMINS],
  ["/station-management", ADMINS],
  ["/messages/approval-queue", ["station_admin"]],
  ["/message-templates", ["station_admin"]],
  ["/messages", ADMINS],
  ["/station-api", ["station_admin"]],
  ["/crm", ADMINS],
  ["/disbursements", TOP_ADMINS],
  ["/reports", ADMINS],
  ["/billing", ["super_admin"]],
];

const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

export function canOpen(pathname: string, role: Role): boolean {
  if (under(pathname, "/settings")) return true;
  // Presenter: strict allow list. The studio home "/" is not for presenters.
  if (role === "presenter") return under(pathname, "/presenter");
  if (pathname === "/") return true;
  if (role === "media_station") {
    if (pathname === "/station-management/shows/create") return false;
    return ["/messages", "/calls", "/station-management/shows", "/campaigns/polls", "/top-fans"].some((p) => under(pathname, p));
  }
  const rule = ROUTE_ROLES.find(([base]) => under(pathname, base));
  return rule ? rule[1].includes(role) : true;
}

/* ── Titles and breadcrumbs ──────────────────────────────────────────────── */
const HOME: Crumb = { label: "Home", href: "/" };
const CAMPAIGNS: Crumb = { label: "Campaigns" };
const STATIONS: Crumb = { label: "Station Management" };
const USERS: Crumb = { label: "Users", href: "/users" };

/** Pattern (":id" matches one segment), page title, crumbs before the title. */
const PAGES: [string, string, Crumb[]][] = [
  ["/", "Dashboard", [HOME]],
  ["/support", "Support Tickets", [HOME]],
  ["/reports", "Reports", [HOME]],
  ["/billing", "Manage Billing", [HOME, { label: "Finance" }]],
  ["/disbursements", "Disbursements", [HOME, { label: "Finance" }]],
  ["/mobile-money", "Mobile Money", [HOME]],
  ["/listener-statement", "Listener Statement", [HOME]],
  ["/listener-statement/:id", "Statement Details", [HOME, { label: "Listener Statement", href: "/listener-statement" }]],
  ["/messages", "All Messages", [HOME]],
  ["/messages/approval-queue", "Approval Queue", [HOME, { label: "Messages", href: "/messages" }]],
  ["/messages/:id", "Message Details", [HOME, { label: "Messages", href: "/messages" }]],
  ["/message-templates", "Message Templates", [HOME, { label: "Messages", href: "/messages" }]],
  ["/station-api", "Station API", [HOME]],
  ["/crm", "CRM", [HOME]],
  ["/crm/:id", "Listener Profile", [HOME, { label: "CRM", href: "/crm" }]],
  ["/crm/:id/interactions", "Interaction History", [HOME, { label: "CRM", href: "/crm" }]],
  ["/calls", "Calls", [HOME]],
  ["/top-fans", "Top Fans", [HOME]],
  ["/top-fans/:id", "Fan Details", [HOME, { label: "Top Fans", href: "/top-fans" }]],
  ["/channels/analytics", "Channel Analytics", [HOME, { label: "Channels" }]],
  ["/channels/challenges", "Challenges", [HOME, CAMPAIGNS]],
  ["/channels/challenges/create", "Create Challenge", [HOME, CAMPAIGNS, { label: "Challenges", href: "/channels/challenges" }]],
  ["/channels/challenges/:id", "Challenge Details", [HOME, CAMPAIGNS, { label: "Challenges", href: "/channels/challenges" }]],
  ["/channels/challenges/:id/edit", "Edit Challenge", [HOME, CAMPAIGNS, { label: "Challenges", href: "/channels/challenges" }]],
  ["/channels/polls", "Channel Polls", [HOME, CAMPAIGNS]],
  ["/channels/polls/create", "Create Channel Poll", [HOME, CAMPAIGNS, { label: "Channel Polls", href: "/channels/polls" }]],
  ["/channels/polls/:id", "Channel Poll Details", [HOME, CAMPAIGNS, { label: "Channel Polls", href: "/channels/polls" }]],
  ["/campaigns/status-posts", "Status Posts", [HOME, CAMPAIGNS]],
  ["/campaigns/status-posts/create", "Create Status Post", [HOME, CAMPAIGNS, { label: "Status Posts", href: "/campaigns/status-posts" }]],
  ["/campaigns/status-posts/:id", "Status Post Details", [HOME, CAMPAIGNS, { label: "Status Posts", href: "/campaigns/status-posts" }]],
  ["/campaigns/status-performance", "Status Performance", [HOME, CAMPAIGNS]],
  ["/campaigns/status-performance/:id", "Status Performance Details", [HOME, CAMPAIGNS, { label: "Status Performance", href: "/campaigns/status-performance" }]],
  ["/campaigns/polls", "Polls", [HOME, CAMPAIGNS]],
  ["/campaigns/polls/create", "Create Poll", [HOME, CAMPAIGNS, { label: "Polls", href: "/campaigns/polls" }]],
  ["/campaigns/polls/:id", "Poll Details", [HOME, CAMPAIGNS, { label: "Polls", href: "/campaigns/polls" }]],
  ["/station-management/radio", "Radio Stations", [STATIONS]],
  ["/station-management/radio/create", "Create Radio Station", [STATIONS, { label: "Radio Stations", href: "/station-management/radio" }]],
  ["/station-management/tv", "TV Stations", [STATIONS]],
  ["/station-management/tv/create", "Create TV Station", [STATIONS, { label: "TV Stations", href: "/station-management/tv" }]],
  ["/station-management/channels", "Channels", [HOME]],
  ["/station-management/channels/create", "Create Channel", [HOME, { label: "Channels", href: "/station-management/channels" }]],
  ["/station-management/channels/:id", "Channel Details", [HOME, { label: "Channels", href: "/station-management/channels" }]],
  ["/station-management/shows", "Shows", [STATIONS]],
  ["/station-management/shows/create", "Add Show", [STATIONS, { label: "Shows", href: "/station-management/shows" }]],
  ["/station-management/shows/:id", "Show Details", [STATIONS, { label: "Shows", href: "/station-management/shows" }]],
  ["/station-management/create", "Create station and admin", [STATIONS]],
  ["/users", "Users", [STATIONS]],
  ["/users/partner-admins", "Partner Admins", [STATIONS, USERS]],
  ["/users/partner-admins/create", "Create Partner Admin", [STATIONS, USERS]],
  ["/users/station-admins", "Station Admins", [STATIONS, USERS]],
  ["/users/station-admins/create", "Create station and admin", [STATIONS, USERS]],
  ["/users/media-stations", "Media Stations", [STATIONS, USERS]],
  ["/users/media-stations/create", "Create Media Station User", [STATIONS, USERS]],
  ["/users/presenters", "Presenters", [STATIONS, USERS]],
  ["/users/presenters/create", "Create Presenter", [STATIONS, USERS]],
  ["/users/customer-care", "Customer Care", [STATIONS, USERS]],
  ["/users/customer-care/create", "Create Customer Care", [STATIONS, USERS]],
  ["/settings", "Settings", [HOME]],
  ["/presenter", "My Show", [{ label: "Home", href: "/presenter" }]],
  ["/presenter/messages", "Messages", [{ label: "Home", href: "/presenter" }]],
  ["/presenter/listener-statements", "Listener Statement", [{ label: "Home", href: "/presenter" }]],
];

export function describePage(pathname: string, role: Role): { title: string; crumbs: Crumb[] } {
  const parts = pathname.split("/").filter(Boolean);
  let best: { row: (typeof PAGES)[number]; wild: number } | null = null;
  for (const row of PAGES) {
    const pattern = row[0].split("/").filter(Boolean);
    if (pattern.length !== parts.length || !pattern.every((p, i) => p.startsWith(":") || p === parts[i])) continue;
    const wild = pattern.filter((p) => p.startsWith(":")).length;
    if (!best || wild < best.wild) best = { row, wild };
  }
  const [, title, before] = best?.row ?? ["", "Dashboard", [HOME]];
  // Media Station opens these from its own menu, so group names it does not have are left out
  const trail = role === "media_station" ? [HOME, ...before.filter((c) => c.href && c.href !== "/" && c.href !== "/users")] : before;
  const crumbs = role === "presenter" && pathname.startsWith("/settings") ? [{ label: "Home", href: "/presenter" }] : trail;
  return { title, crumbs: [...crumbs, { label: title }] };
}

/** Overview pages sit on the tinted page colour; every other page is one flat white workspace. */
export const isOverview = (pathname: string) => pathname === "/" || pathname === "/presenter";
