"use client";

import { useState } from "react";
import { TablePagination } from "@/components/shared/table-pagination";
import { PageHeading } from "@/components/va/page-frame";
import { ButtonTabs, EmptyRow, TableWrap, ToneBadge } from "@/components/va/pieces";
import { statementTone, type Statement } from "@/components/listener-statement-content";
import { useGetStatementsQuery } from "@/features/statement/statementApi";
import { useGetListenerByIdQuery } from "@/features/crm/crmApi";
import { useTimezone } from "@/hooks/use-timezone";
import { money, tableDate } from "@/utils/table-format";

const PER_PAGE = 10;

/** A listener's messages and calls, newest first. The server limits the rows to what the role may see. */
export function ListenerActivity({ userId, type }: { userId: string; type?: "Message" | "Call" }) {
  const timezone = useTimezone();
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, isFetching } = useGetStatementsQuery({ userId, type, page, limit: PER_PAGE });
  const rows: (Statement & { currencySymbol?: string })[] = Array.isArray(data?.data) ? data.data : (data?.data?.statements ?? []);
  const total: number = data?.meta?.total ?? rows.length;
  const pages: number = data?.meta?.totalPage ?? 1;

  return (
    <>
      <TableWrap boxed>
        <table className="min-w-[900px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Received</th>
              <th>Type</th>
              <th>Station</th>
              <th>Show</th>
              <th>Amount</th>
              <th>Credits</th>
              <th>Ticket</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s, i) => (
              <tr key={s._id}>
                <td>{(page - 1) * PER_PAGE + i + 1}</td>
                <td className="whitespace-nowrap">{tableDate(s.createdAt, timezone)}</td>
                <td>{s.type}</td>
                <td>{s.mediaStation || "—"}</td>
                <td>{s.showName || "—"}</td>
                <td className="whitespace-nowrap">{s.isFree ? "Free" : money(s.amount, s.currency || s.currencySymbol || "UGX")}</td>
                <td>{s.creditsUsed ?? "—"}</td>
                <td className="whitespace-nowrap">{s.ticket || "—"}</td>
                <td><ToneBadge tone={statementTone(s.status || "Successful")}>{s.status || "Successful"}</ToneBadge></td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={9}>{isLoading ? "Loading activity…" : isError ? "The activity could not be loaded. Please try again." : "No interactions recorded yet."}</EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      {total > 0 && <TablePagination pg={page} totalPages={pages} totalItems={total} itemLabel="interactions" setPg={setPage} shown={rows.length} />}
    </>
  );
}

type Tab = "all" | "messages" | "calls";

export default function InteractionHistoryContent({ listenerId }: { listenerId: string }) {
  const [tab, setTab] = useState<Tab>("all");
  const { data: listenerData, isError } = useGetListenerByIdQuery(listenerId);
  const listener = listenerData?.data;
  const name: string = listener?.fullName || listener?.phone || "Listener";

  const { data: all } = useGetStatementsQuery({ userId: listenerId, page: 1, limit: 1 });
  const { data: messages } = useGetStatementsQuery({ userId: listenerId, type: "Message", page: 1, limit: 1 });
  const { data: calls } = useGetStatementsQuery({ userId: listenerId, type: "Call", page: 1, limit: 1 });

  if (isError) return <p className="py-11 text-center text-sm text-muted-foreground">Listener not found.</p>;

  return (
    <>
      <PageHeading
        title="Interaction history"
        crumbs={[{ label: "Home", href: "/" }, { label: "CRM", href: "/crm" }, { label: name, href: `/crm/${listenerId}` }, { label: "Interaction history" }]}
        note={listener?.phone || undefined}
      />
      <ButtonTabs<Tab>
        label="Interaction type"
        value={tab}
        onChange={setTab}
        items={[
          { id: "all", label: "All", count: all?.meta?.total },
          { id: "messages", label: "Messages", count: messages?.meta?.total },
          { id: "calls", label: "Calls", count: calls?.meta?.total },
        ]}
      />
      <ListenerActivity key={tab} userId={listenerId} type={tab === "messages" ? "Message" : tab === "calls" ? "Call" : undefined} />
    </>
  );
}
