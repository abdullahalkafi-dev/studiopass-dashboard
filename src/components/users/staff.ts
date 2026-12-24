import type { Role } from "@/lib/access/permissions";
import type { StaffMember, StaffRole } from "@/features/user/userApi";

export type { StaffMember, StaffRole };

export const ROLE_LABEL: Record<StaffRole, string> = {
  partner_admin: "Partner Admin",
  station_admin: "Station Admin",
  media_station: "Media Station",
  presenter: "Presenter",
  customer_care: "Customer Care",
};

export const ROLE_HINT: Record<StaffRole, string> = {
  partner_admin: "Runs one partner organisation: its stations, staff and reports. Creates the partner too.",
  station_admin: "Runs one station. Creates the station and its first admin together.",
  media_station: "Studio account for one station: live messages, calls and shows.",
  presenter: "Sees assigned shows, their messages and masked statements.",
  customer_care: "Helps listeners in one country or everywhere.",
};

/** Accounts each role may create. The server checks the same rules again. */
const CREATABLE: Partial<Record<Role, StaffRole[]>> = {
  super_admin: ["partner_admin", "station_admin", "media_station", "presenter", "customer_care"],
  partner_admin: ["station_admin", "media_station", "presenter"],
  station_admin: ["media_station", "presenter"],
};
export const creatableRoles = (viewer: Role): StaffRole[] => CREATABLE[viewer] ?? [];

/** Accounts each role finds in the directory. */
const VISIBLE: Partial<Record<Role, StaffRole[]>> = {
  super_admin: ["partner_admin", "station_admin", "media_station", "presenter", "customer_care"],
  partner_admin: ["station_admin", "media_station", "presenter", "customer_care"],
  station_admin: ["media_station", "presenter"],
};
export const visibleRoles = (viewer: Role): StaffRole[] => VISIBLE[viewer] ?? [];

export const CATEGORY_LABEL: Record<string, string> = { radio: "Radio", tv: "TV", channel: "Channel" };

export const CHANNEL_TYPES = [
  { value: "challenges", label: "Challenges" },
  { value: "polls", label: "Polls / Vote" },
  { value: "message_chat", label: "Message / Chat" },
];

/** Reads the message of a failed request, or falls back to a plain sentence. */
export function serverMessage(error: unknown, fallback: string): string {
  const e = error as { data?: { message?: string } } | undefined;
  return e?.data?.message || fallback;
}

/** The id of a value that may be a plain id or a filled-in record. */
export function idOf(value: unknown): string {
  if (value && typeof value === "object") {
    const v = value as { _id?: unknown; id?: unknown };
    return String(v._id ?? v.id ?? "");
  }
  return value ? String(value) : "";
}

export const initialsOf = (name?: string | null) =>
  (name ?? "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
