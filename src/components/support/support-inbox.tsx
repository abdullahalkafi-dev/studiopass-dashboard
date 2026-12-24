"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/shared/section-header";
import { TablePagination } from "@/components/shared/table-pagination";
import { PageTools } from "@/components/va/page-frame";
import { GhostAction, PrimaryAction, SearchBox } from "@/components/va/toolbar";
import { ButtonTabs, EmptyRow, Panel, TableWrap } from "@/components/va/pieces";
import { EntityDetailsModal, type SupportEntity } from "@/components/support/entity-details-modal";
import { TicketDialog, listenerName, type Ticket } from "@/components/support/ticket-dialog";
import { initialsOf } from "@/components/crm-content";
import {
  useClaimTicketMutation,
  useGetClosedTicketsQuery,
  useGetMyTicketsQuery,
  useGetUnassignedQueueQuery,
  useSearchSupportEntitiesQuery,
} from "@/features/support/supportApi";
import { useDebounced } from "@/hooks/use-debounced";
import { useTimezone } from "@/hooks/use-timezone";
import { count, tableDate } from "@/utils/table-format";

type Tab = "unassigned" | "mine" | "closed";

const PER_PAGE = 20;
/** A search looks through this many of the newest tickets in each tab. */
const SEARCH_LIMIT = 100;

interface TicketList {
  data?: Ticket[];
  meta?: { total?: number; totalPage?: number };
}

interface SearchResults {
  users: SupportEntity[];
  transactions: SupportEntity[];
  statements: SupportEntity[];
  stations: SupportEntity[];
}
const NOTHING: SearchResults = { users: [], transactions: [], statements: [], stations: [] };

const describe = {
  users: (u: SupportEntity) => [u.fullName || "User", u.phone || u.email || u._id],
  transactions: (t: SupportEntity) => [`${t.amount} credits (${String(t.type ?? "").replace(/_/g, " ")})`, `Ref: ${t.paymentReference || t._id}`],
  statements: (s: SupportEntity) => [`Ticket ${s.ticket}`, s.msisdn],
  stations: (s: SupportEntity) => [s.name, s.stationCode],
};
const GROUPS: { key: keyof SearchResults; title: string }[] = [
  { key: "users", title: "Users and listeners" },
  { key: "transactions", title: "Credit transactions" },
  { key: "statements", title: "Statements" },
  { key: "stations", title: "Stations" },
];

export default function SupportInbox() {
  const timezone = useTimezone();
  const [tab, setTab] = useState<Tab>("unassigned");
  const [pages, setPages] = useState<Record<Tab, number>>({ unassigned: 1, mine: 1, closed: 1 });
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<Ticket | null>(null);
  const [entity, setEntity] = useState<SupportEntity | null>(null);
  const term = useDebounced(search.trim());

  const args = (t: Tab) => (term ? { page: 1, limit: SEARCH_LIMIT } : { page: pages[t], limit: PER_PAGE });
  const lists = {
    unassigned: useGetUnassignedQueueQuery(args("unassigned")),
    mine: useGetMyTicketsQuery(args("mine")),
    closed: useGetClosedTicketsQuery(args("closed")),
  };
  const { data: searchData, isFetching: searching } = useSearchSupportEntitiesQuery(term, { skip: !term });
  const results: SearchResults = (term && searchData?.data) || NOTHING;
  const [claimTicket, { isLoading: claiming }] = useClaimTicketMutation();

  // The server matches the number for us, so a masked listener is still found by the full number
  const foundUsers = new Set(results.users.map((u) => u._id));
  const q = term.toLowerCase();
  const matches = (t: Ticket) =>
    !q ||
    `${t.ticketId} ${listenerName(t)} ${t.userId?.phone ?? ""} ${t.lastMessage ?? ""}`.toLowerCase().includes(q) ||
    (!!t.userId && foundUsers.has(t.userId._id));

  const listOf = (t: Tab) => (lists[t].data as TicketList | undefined) ?? {};
  const rowsOf = (t: Tab) => (listOf(t).data ?? []).filter(matches);
  const totalOf = (t: Tab) => (term ? rowsOf(t).length : listOf(t).meta?.total);

  const rows = rowsOf(tab);
  const current = lists[tab];
  const page = term ? 1 : pages[tab];
  const total = totalOf(tab) ?? rows.length;
  const hasResults = GROUPS.some((g) => results[g.key].length > 0);

  const claim = async (id: string) => {
    try {
      await claimTicket(id).unwrap();
      toast.success("Ticket claimed. It is now in My Tickets.");
      setTab("mine");
    } catch (err) {
      toast.error((err as { data?: { message?: string } })?.data?.message || "The ticket was not claimed. Please try again.");
    }
  };

  const setPage = (fn: (p: number) => number) => setPages((p) => ({ ...p, [tab]: fn(p[tab]) }));
  const action = tab === "unassigned" ? "Claim ticket" : tab === "mine" ? "Reply" : "View";

  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={setSearch} placeholder="Ticket, phone or listener" />
        <PrimaryAction
          icon={null}
          onClick={() => {
            setTab("unassigned");
            setSearch("");
            setPages((p) => ({ ...p, unassigned: 1 }));
          }}
        >
          Open queue
        </PrimaryAction>
      </PageTools>

      {term && (
        <Panel title="Matching records" className="mb-[18px]">
          {!hasResults ? (
            <p className="text-sm text-muted-foreground">
              {searching ? "Searching…" : "No matching users, transactions, statements or stations. A phone number is found by the full number, its first 4 digits or its last 3."}
            </p>
          ) : (
            <div className="grid max-h-80 gap-x-10 gap-y-4 overflow-y-auto md:grid-cols-2">
              {GROUPS.filter((g) => results[g.key].length > 0).map((g) => (
                <section key={g.key}>
                  <h3 className="mb-1 text-xs font-semibold text-muted-foreground">{g.title}</h3>
                  <ul>
                    {results[g.key].map((item) => {
                      const [title, sub] = describe[g.key](item);
                      return (
                        <li key={item._id}>
                          <button type="button" onClick={() => setEntity(item)} className="flex min-h-[44px] w-full items-center justify-between gap-3 border-b border-border py-2 text-left text-sm hover:bg-tint">
                            <span className="min-w-0">
                              <span className="block truncate font-medium">{title}</span>
                              <span className="block truncate text-xs text-muted-foreground">{sub}</span>
                            </span>
                            <span className="shrink-0 pr-1 text-link">View</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </Panel>
      )}

      <ButtonTabs<Tab>
        label="Ticket queue"
        value={tab}
        onChange={setTab}
        items={[
          { id: "unassigned", label: "Unassigned", count: totalOf("unassigned") },
          { id: "mine", label: "My Tickets", count: totalOf("mine") },
          { id: "closed", label: "Closed", count: totalOf("closed") },
        ]}
      />

      <TableWrap>
        <table className="min-w-[900px]" aria-busy={current.isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Ticket</th>
              <th>Listener</th>
              <th>Subject</th>
              <th>Country</th>
              <th>Updated</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => (
              <tr key={t._id}>
                <td>{(page - 1) * PER_PAGE + i + 1}</td>
                <td>
                  <button type="button" onClick={() => setOpen(t)} className="whitespace-nowrap rounded text-left text-link hover:underline">{t.ticketId}</button>
                </td>
                <td>
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    <Avatar src={t.userId?.avatar} initials={initialsOf(listenerName(t))} />
                    {listenerName(t)}
                  </span>
                </td>
                <td>
                  <span className="block max-w-[280px] truncate">{t.lastMessage || "Support inquiry"}</span>
                </td>
                <td>{t.countryId?.name || "—"}</td>
                <td className="whitespace-nowrap">{tableDate(t.updatedAt, timezone)}</td>
                <td>
                  <GhostAction onClick={() => (tab === "unassigned" ? claim(t._id) : setOpen(t))} disabled={tab === "unassigned" && claiming}>{action}</GhostAction>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={7}>
                {current.isLoading ? "Loading tickets…" : current.isError ? "The tickets could not be loaded. Please try again." : term ? "No tickets in this tab match your search." : "No support tickets in this tab."}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      {term ? (
        (listOf(tab).meta?.total ?? 0) > SEARCH_LIMIT && (
          <p className="px-4 py-[9px] text-sm text-muted-foreground">Searched the newest {count(SEARCH_LIMIT)} tickets in this tab.</p>
        )
      ) : (
        <TablePagination pg={page} totalPages={listOf(tab).meta?.totalPage ?? 1} totalItems={total} itemLabel="tickets" setPg={setPage} shown={rows.length} />
      )}

      {open && (
        <TicketDialog
          key={open._id}
          ticket={open}
          onClaim={claim}
          claiming={claiming}
          onProfile={(listener) => setEntity({ ...listener, entityType: "user" })}
          onClose={() => setOpen(null)}
        />
      )}
      {entity && <EntityDetailsModal key={entity._id} entity={entity} onClose={() => setEntity(null)} />}
    </>
  );
}
