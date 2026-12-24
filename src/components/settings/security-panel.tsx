"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { TablePagination } from "@/components/shared/table-pagination";
import { EmptyRow, TableWrap, ToneBadge } from "@/components/va/pieces";
import { useGetAuditLogsQuery, useGetSecuritySettingsQuery, useUpdateSecuritySettingsMutation } from "@/features/settings/settingsApi";
import { useTimezone } from "@/hooks/use-timezone";
import { tableDate } from "@/utils/table-format";
import { FormError, SaveButton, serverMessage, ToggleRow } from "./controls";

const ROLES: Record<string, string> = {
  super_admin: "Super Admin",
  partner_admin: "Partner Admin",
  station_admin: "Station Admin",
  media_station: "Media Station",
  presenter: "Presenter",
  customer_care: "Customer Care",
};
const PER_PAGE = 10;

/** Super Admin only: who must use two-factor sign in, and the security log. */
export function SecurityPanel() {
  const { data, isLoading, isError, refetch } = useGetSecuritySettingsQuery();
  return (
    <>
      <div className="max-w-[648px]">
        {data?.data ? (
          <EnforcementForm key={data.data._id} enforce={data.data.enforce2FA} roles={data.data.enforcedRoles ?? []} />
        ) : (
          <p className="py-6 text-sm text-muted-foreground">
            {isLoading || !isError ? "Loading security settings…" : (
              <>The security settings could not be loaded. <button type="button" onClick={refetch} className="text-link hover:underline">Try again</button></>
            )}
          </p>
        )}
      </div>
      <AuditLog />
    </>
  );
}

function EnforcementForm({ enforce, roles }: { enforce: boolean; roles: string[] }) {
  const [on, setOn] = useState(enforce);
  const [chosen, setChosen] = useState(roles);
  const [failure, setFailure] = useState("");
  const [update, { isLoading }] = useUpdateSecuritySettingsMutation();

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setFailure("");
    try {
      await update({ enforce2FA: on, enforcedRoles: chosen }).unwrap();
      toast.success("Security settings saved.");
    } catch (err) {
      setFailure(serverMessage(err, "The security settings could not be saved. Please try again."));
    }
  };

  return (
    <form onSubmit={save} className="grid gap-4">
      <div className="-mx-[15px]">
        <ToggleRow
          title="Require two-factor sign in"
          description="People with the chosen roles must set up an authenticator app before they can use the dashboard."
          checked={on}
          onChange={setOn}
        />
      </div>
      {on && (
        <fieldset>
          <legend className="mb-2 text-sm">Required for</legend>
          <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3">
            {Object.entries(ROLES).map(([role, label]) => (
              <label key={role} className="flex min-h-[45px] cursor-pointer items-center gap-2.5 rounded-lg border border-border px-[13px] text-sm hover:bg-tint has-checked:border-ring has-checked:bg-tint">
                <input
                  type="checkbox"
                  checked={chosen.includes(role)}
                  onChange={() => setChosen((c) => (c.includes(role) ? c.filter((r) => r !== role) : [...c, role]))}
                  className="h-4 w-4 accent-[var(--filter)]"
                />
                {label}
              </label>
            ))}
          </div>
          {!chosen.length && <p className="mt-2 text-xs text-muted-foreground">No role is chosen, so nobody is asked to set it up.</p>}
        </fieldset>
      )}
      <FormError>{failure}</FormError>
      <SaveButton loading={isLoading} />
    </form>
  );
}

function AuditLog() {
  const timezone = useTimezone();
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, isFetching } = useGetAuditLogsQuery({ page, limit: PER_PAGE });
  const rows = data?.data ?? [];
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-[17px] font-semibold leading-[25.5px] tracking-[-0.25px]">Security log</h2>
      <TableWrap>
        <table className="min-w-[820px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Created date</th>
              <th>Action</th>
              <th>User</th>
              <th>Role</th>
              <th>Status</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((log, i) => (
              <tr key={log._id}>
                <td>{(page - 1) * PER_PAGE + i + 1}</td>
                <td className="whitespace-nowrap">{tableDate(log.createdAt, timezone)}</td>
                <td className="whitespace-nowrap">{actionLabel(log.action)}</td>
                <td>{log.usernameOrPhone || "—"}</td>
                <td className="whitespace-nowrap">{log.role ? ROLES[log.role] ?? log.role : "—"}</td>
                <td><ToneBadge tone={log.status === "SUCCESS" ? "ok" : "bad"}>{log.status === "SUCCESS" ? "Successful" : "Failed"}</ToneBadge></td>
                <td className="min-w-[200px]">{log.reason || "—"}</td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={7}>{isLoading ? "Loading the security log…" : isError ? "The security log could not be loaded. Please try again." : "Nothing has been logged yet."}</EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={data?.meta?.totalPage ?? 1} totalItems={data?.meta?.total ?? rows.length} itemLabel="entries" setPg={setPage} shown={rows.length} />
    </section>
  );
}

/** "LOGIN_SUCCESS" → "Login". The status column already says how it ended. */
function actionLabel(action: string) {
  const text = action.replace(/_(SUCCESS|FAILED)$/, "").replace(/_/g, " ").toLowerCase();
  return (text.charAt(0).toUpperCase() + text.slice(1)).replace(/\b2fa\b/i, "2FA");
}
