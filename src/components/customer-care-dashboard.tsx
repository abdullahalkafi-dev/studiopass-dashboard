"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Counters } from "@/components/features/dashboard/counters";
import { NOT_AVAILABLE, PanelLink } from "@/components/features/dashboard/parts";
import { ListenerAvatar } from "@/components/messages/parts";
import { EntityDetailsModal, type SupportEntity } from "@/components/support/entity-details-modal";
import { listenerName, TicketDialog, type Ticket } from "@/components/support/ticket-dialog";
import { PageHeading, PageTools } from "@/components/va/page-frame";
import { EmptyRow, TableWrap } from "@/components/va/pieces";
import { GhostAction, PrimaryAction, SearchBox } from "@/components/va/toolbar";
import { useClaimTicketMutation, useGetMyTicketsQuery, useGetSupportStatsQuery } from "@/features/support/supportApi";
import { useGetMyProfileQuery } from "@/features/user/userApi";
import { count } from "@/utils/table-format";

const SHOWN = 5;

export default function CustomerCareDashboard() {
  const { data: profile } = useGetMyProfileQuery();
  const stats = useGetSupportStatsQuery({});
  const mine = useGetMyTicketsQuery({});
  const [claimTicket, { isLoading: claiming }] = useClaimTicketMutation();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<Ticket | null>(null);
  const [entity, setEntity] = useState<SupportEntity | null>(null);

  const figures = stats.data?.data;
  const value = (n?: number) => (n !== undefined && n !== null ? count(n) : stats.isLoading ? "…" : NOT_AVAILABLE);
  const country: string | undefined = profile?.data?.countryName || undefined;

  const tickets: Ticket[] = mine.data?.data ?? [];
  const term = search.trim().toLowerCase();
  const found = tickets.filter((t) => !term || `${t.ticketId} ${listenerName(t)} ${t.userId?.phone ?? ""} ${t.lastMessage ?? ""}`.toLowerCase().includes(term));
  const total: number = mine.data?.meta?.total ?? tickets.length;
  const rows = found.slice(0, SHOWN);

  const claim = async (id: string) => {
    try {
      await claimTicket(id).unwrap();
      toast.success("Ticket claimed.");
    } catch (err) {
      toast.error((err as { data?: { message?: string } })?.data?.message || "The ticket was not claimed. Please try again.");
    }
  };

  return (
    <>
      <PageHeading title="Customer Care Dashboard" crumbs={[{ label: country ? `${country} · Local support inbox` : "Support inbox" }]} />
      <PageTools>
        <SearchBox value={search} onChange={setSearch} placeholder="Ticket, phone or listener" />
        <PrimaryAction href="/support" icon={null}>Open queue</PrimaryAction>
      </PageTools>

      <Counters
        items={[
          { label: "Unassigned", value: value(figures?.openUnassigned) },
          { label: "My tickets", value: value(figures?.activeAssigned) },
          { label: "Closed", value: value(figures?.totalResolved) },
          { label: "Listeners served", value: value(figures?.uniqueListenersServed) },
        ]}
      />

      <div className="mb-[18px] flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold leading-[25.5px] tracking-[-0.25px]">My active tickets</h2>
        <PanelLink href="/support">All tickets</PanelLink>
      </div>
      <TableWrap boxed>
        <table className="min-w-[640px]" aria-busy={mine.isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Ticket</th>
              <th>Listener</th>
              <th>Subject</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => (
              <tr key={t._id}>
                <td>{i + 1}</td>
                <td className="whitespace-nowrap">{t.ticketId}</td>
                <td>
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    <ListenerAvatar name={listenerName(t)} src={t.userId?.avatar} />
                    {listenerName(t)}
                  </span>
                </td>
                <td>
                  <span className="block max-w-[320px] truncate">{t.lastMessage || "Support inquiry"}</span>
                </td>
                <td>
                  <GhostAction aria-label={`Reply to ticket ${t.ticketId}`} onClick={() => setOpen(t)}>Reply</GhostAction>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={5}>
                {mine.isLoading ? "Loading tickets…" : mine.isError ? "Your tickets could not be loaded. Please try again." : term ? "None of your tickets match this search." : "No ticket is assigned to you. Open the queue to take one."}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      {found.length > SHOWN && !term && (
        <p className="px-4 py-[9px] text-sm text-muted-foreground">
          Showing {SHOWN} of {count(total)} tickets.
        </p>
      )}

      {open && (
        <TicketDialog key={open._id} ticket={open} onClaim={claim} claiming={claiming} onProfile={(listener) => setEntity({ ...listener, entityType: "user" })} onClose={() => setOpen(null)} />
      )}
      {entity && <EntityDetailsModal key={entity._id} entity={entity} onClose={() => setEntity(null)} />}
    </>
  );
}
