"use client";

import { useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/shared/section-header";
import { PageTools } from "@/components/va/page-frame";
import { DownloadButton, SearchBox } from "@/components/va/toolbar";
import { CountTabs, EmptyRow, IconAction, StateBadge, TableWrap } from "@/components/va/pieces";
import { initialsOf } from "@/components/crm-content";
import { useGetTopFansQuery } from "@/features/user/userApi";
import { useTimezone } from "@/hooks/use-timezone";
import { count, saveFile, tableDate, toCsv } from "@/utils/table-format";

interface TopFan {
  id: string;
  name?: string;
  phone?: string;
  rank?: number;
  status?: string;
  messages?: number;
  calls?: number;
  lastActive?: string;
}

type Tab = "all" | "active" | "inactive";

export default function TopFansContent() {
  const timezone = useTimezone();
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const { data, isLoading, isError } = useGetTopFansQuery({});
  const fans: TopFan[] = data?.data ?? [];

  // The list is a short ranking sent in one answer, so searching it here covers all of it
  const q = search.trim().toLowerCase();
  const found = q ? fans.filter((f) => `${f.name ?? ""} ${f.phone ?? ""}`.toLowerCase().includes(q)) : fans;
  const inactive = found.filter((f) => f.status === "Inactive");
  const active = found.filter((f) => f.status !== "Inactive");
  const rows = tab === "active" ? active : tab === "inactive" ? inactive : found;

  const messages = rows.reduce((sum, f) => sum + (f.messages ?? 0), 0);
  const calls = rows.reduce((sum, f) => sum + (f.calls ?? 0), 0);

  const download = () => {
    const head = ["Rank", "Listener", "Phone", "Messages", "Calls", "Last active", "Status"];
    const body = rows.map((f) => [f.rank, f.name, f.phone, f.messages ?? 0, f.calls ?? 0, tableDate(f.lastActive, timezone), f.status ?? "Active"]);
    saveFile(toCsv([head, ...body]), "top-fans.csv");
  };

  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={setSearch} placeholder="Name or phone" />
        <DownloadButton onClick={download} disabled={!rows.length} label="Download top fans" />
      </PageTools>

      <CountTabs<Tab>
        value={tab}
        onChange={setTab}
        items={[
          { id: "all", label: "All", count: found.length },
          { id: "active", label: "Active", count: active.length, tone: "ok" },
          { id: "inactive", label: "Inactive", count: inactive.length, tone: "bad" },
        ]}
      />

      <TableWrap stickyActions>
        <table className="min-w-[720px]">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Listener</th>
              <th>Messages</th>
              <th>Calls</th>
              <th>Last active</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((fan) => (
              <tr key={fan.id}>
                <td>{fan.rank}</td>
                <td>
                  <span className="flex items-center gap-2.5">
                    <Avatar initials={initialsOf(fan.name)} />
                    <Link href={`/top-fans/${fan.id}`} className="whitespace-nowrap hover:underline">{fan.name || "Anonymous fan"}</Link>
                  </span>
                </td>
                <td>{count(fan.messages ?? 0)}</td>
                <td>{count(fan.calls ?? 0)}</td>
                <td className="whitespace-nowrap">{tableDate(fan.lastActive, timezone)}</td>
                <td><StateBadge on={fan.status !== "Inactive"}>{fan.status || "Active"}</StateBadge></td>
                <td><IconAction kind="view" label={`View ${fan.name || "fan"}`} href={`/top-fans/${fan.id}`} /></td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={7}>{isLoading ? "Loading top fans…" : isError ? "Top fans could not be loaded. Please try again." : "No fans found."}</EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      {rows.length > 0 && (
        <p className="px-4 py-[9px] text-sm text-muted-foreground max-sm:px-1">
          {count(rows.length)} fans · {count(messages)} messages · {count(calls)} calls
        </p>
      )}
    </>
  );
}
