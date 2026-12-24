"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Notice } from "@/components/shared/notice";
import { ApiDocs } from "@/components/station-api/api-docs";
import { ApiPlayground } from "@/components/station-api/api-playground";
import { ConfirmKeyDialog, CreateKeyDialog, errorText, NewKeyDialog, RevealKeyDialog } from "@/components/station-api/key-dialogs";
import { RequestLog } from "@/components/station-api/request-log";
import { PageTools } from "@/components/va/page-frame";
import { ButtonTabs, EmptyRow, IconAction, RowActions, StateBadge, TableWrap, ToneBadge } from "@/components/va/pieces";
import { PrimaryAction } from "@/components/va/toolbar";
import { useDeleteKeyMutation, useGetKeysQuery, useGetStatsQuery, useRegenerateKeyMutation, type StationApiKey } from "@/features/station-api/stationApiKeyApi";
import { useTimezone } from "@/hooks/use-timezone";
import { useAppSelector } from "@/store/hooks";
import { count, tableDate } from "@/utils/table-format";

type Tab = "keys" | "log" | "test" | "docs";
type Asking = { kind: "reveal" | "regenerate" | "deactivate"; key: StationApiKey };

export default function StationApiContent() {
  const timezone = useTimezone();
  const rawStation = useAppSelector((s) => s.auth.user?.stationId) as unknown;
  const stationId = typeof rawStation === "object" && rawStation ? String((rawStation as { _id?: string; id?: string })._id ?? (rawStation as { id?: string }).id ?? "") : String(rawStation ?? "");

  const [tab, setTab] = useState<Tab>("keys");
  const [creating, setCreating] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [asking, setAsking] = useState<Asking | null>(null);

  const { data: keys, isLoading, isError } = useGetKeysQuery({ stationId }, { skip: !stationId });
  const { data: stats } = useGetStatsQuery({ stationId }, { skip: !stationId });
  const [regenerateKey, { isLoading: regenerating }] = useRegenerateKeyMutation();
  const [deleteKey, { isLoading: deactivating }] = useDeleteKeyMutation();

  if (!stationId) return <Notice title="No station" message="Your account is not linked to a station, so there are no API keys to manage." />;

  const regenerate = async (id: string) => {
    try {
      const result = await regenerateKey(id).unwrap();
      setAsking(null);
      setNewKey(result.key ?? "");
      toast.success("Key regenerated. The old key no longer works.");
    } catch (err) {
      toast.error(errorText(err, "The key could not be regenerated. Please try again."));
    }
  };

  const deactivate = async (id: string) => {
    try {
      await deleteKey(id).unwrap();
      setAsking(null);
      toast.success("Key deactivated.");
    } catch (err) {
      toast.error(errorText(err, "The key could not be deactivated. Please try again."));
    }
  };

  return (
    <>
      <PageTools>
        <PrimaryAction onClick={() => setCreating(true)}>Create API key</PrimaryAction>
      </PageTools>

      <ButtonTabs<Tab>
        value={tab}
        onChange={setTab}
        items={[
          { id: "keys", label: "API keys", count: keys?.length },
          { id: "log", label: "Requests", count: stats?.totalHits },
          { id: "test", label: "Test a key" },
          { id: "docs", label: "Documentation" },
        ]}
      />

      {tab === "keys" && (
        <TableWrap stickyActions>
          <table className="min-w-[860px]">
            <thead>
              <tr>
                <th>S/N</th>
                <th>Name</th>
                <th>Type</th>
                <th>Created date</th>
                <th>Last used</th>
                <th>Requests</th>
                <th>Average response</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(keys ?? []).map((key, i) => (
                <tr key={key._id}>
                  <td>{i + 1}</td>
                  <td>{key.name}</td>
                  <td><ToneBadge tone={key.type === "production" ? "info" : "wait"}>{key.type === "production" ? "Production" : "Sandbox"}</ToneBadge></td>
                  <td className="whitespace-nowrap">{tableDate(key.createdAt, timezone)}</td>
                  <td className="whitespace-nowrap">{key.lastUsedAt ? tableDate(key.lastUsedAt, timezone) : "Never"}</td>
                  <td>{count(key.totalHits)}</td>
                  <td className="whitespace-nowrap">{key.avgResponseTimeMs ? `${key.avgResponseTimeMs} ms` : "—"}</td>
                  <td><StateBadge on={key.isActive}>{key.isActive ? "Active" : "Inactive"}</StateBadge></td>
                  <td>
                    <RowActions>
                      <IconAction kind="view" label={`Show key ${key.name}`} disabled={!key.isActive} onClick={() => setAsking({ kind: "reveal", key })} />
                      <IconAction icon={<RefreshCw size={17} strokeWidth={1.8} />} label={`Regenerate key ${key.name}`} disabled={!key.isActive} onClick={() => setAsking({ kind: "regenerate", key })} />
                      <IconAction kind="disable" label={`Deactivate key ${key.name}`} disabled={!key.isActive} onClick={() => setAsking({ kind: "deactivate", key })} />
                    </RowActions>
                  </td>
                </tr>
              ))}
              {!keys?.length && <EmptyRow colSpan={9}>{isLoading ? "Loading API keys…" : isError ? "The API keys could not be loaded. Please try again." : "No API keys yet. Create one to get started."}</EmptyRow>}
            </tbody>
          </table>
        </TableWrap>
      )}
      {tab === "log" && <RequestLog stationId={stationId} stats={stats} />}
      {/* Kept mounted so the pasted key and the answer survive a look at the documentation */}
      <div hidden={tab !== "test"}><ApiPlayground /></div>
      {tab === "docs" && <ApiDocs />}

      {creating && (
        <CreateKeyDialog
          stationId={stationId}
          onClose={() => setCreating(false)}
          onCreated={(key) => {
            setCreating(false);
            setNewKey(key);
            toast.success("API key created.");
          }}
        />
      )}
      {newKey && <NewKeyDialog value={newKey} onClose={() => setNewKey("")} />}
      {asking?.kind === "reveal" && <RevealKeyDialog apiKey={asking.key} onClose={() => setAsking(null)} />}
      {asking?.kind === "regenerate" && (
        <ConfirmKeyDialog title="Regenerate this key?" action="Regenerate" loading={regenerating} onConfirm={() => regenerate(asking.key._id)} onClose={() => setAsking(null)}>
          &quot;{asking.key.name}&quot; gets a new key. The old one stops working at once, so every screen that uses it must be updated.
        </ConfirmKeyDialog>
      )}
      {asking?.kind === "deactivate" && (
        <ConfirmKeyDialog title="Deactivate this key?" action="Deactivate" danger loading={deactivating} onConfirm={() => deactivate(asking.key._id)} onClose={() => setAsking(null)}>
          &quot;{asking.key.name}&quot; stops working at once and cannot be turned on again.
        </ConfirmKeyDialog>
      )}
    </>
  );
}
