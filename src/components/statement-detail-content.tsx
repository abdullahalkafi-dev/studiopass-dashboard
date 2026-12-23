"use client";

import { PageHeading } from "@/components/va/page-frame";
import { Panel } from "@/components/va/pieces";
import { StatementRows, type Statement } from "@/components/listener-statement-content";
import { useGetStatementByIdQuery } from "@/features/statement/statementApi";
import { useTimezone } from "@/hooks/use-timezone";
import { useRole } from "@/contexts/role-context";
import { getFieldVisibility } from "@/lib/access/permissions";

/** Full-page version of the ticket dialog, kept for links that were saved or shared. */
export default function StatementDetailContent({ id }: { id: string }) {
  const timezone = useTimezone();
  const role = useRole();
  const { data, isLoading } = useGetStatementByIdQuery(id);
  const row = data?.data as Statement | undefined;

  return (
    <>
      <PageHeading
        title={row ? `Statement ${row.ticket}` : "Statement details"}
        crumbs={[{ label: "Home", href: "/" }, { label: "Listener Statement", href: "/listener-statement" }, { label: "Details" }]}
      />
      <Panel className="max-w-[760px]">
        {row ? (
          <StatementRows
            row={row}
            timezone={timezone}
            showStation={getFieldVisibility(role, "listener_statements", "mediaStation") === "visible"}
            showRef={getFieldVisibility(role, "listener_statements", "stationRef") === "visible"}
          />
        ) : (
          <p className="py-8 text-center text-muted-foreground">{isLoading ? "Loading…" : "This statement could not be found."}</p>
        )}
      </Panel>
    </>
  );
}
