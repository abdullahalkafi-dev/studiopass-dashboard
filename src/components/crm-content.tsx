"use client";

import { useState } from "react";
import { toast } from "sonner";
import { TablePagination } from "@/components/shared/table-pagination";
import { Avatar } from "@/components/shared/section-header";
import { ImageModal } from "@/components/shared/image-modal";
import { PageHeading, PageTools } from "@/components/va/page-frame";
import { DownloadButton, FilterButton, SearchBox } from "@/components/va/toolbar";
import { DialogCancel, DialogConfirm, Field, SelectInput, VaDialog } from "@/components/va/dialog";
import { EmptyRow, IconAction, StateBadge, TableWrap } from "@/components/va/pieces";
import { useRole } from "@/contexts/role-context";
import { useGetListenersQuery, useLazyGetListenersQuery } from "@/features/crm/crmApi";
import { useGetCountriesQuery } from "@/features/country/countryApi";
import { useGetStatementKPIsQuery } from "@/features/statement/statementApi";
import { useTimezone } from "@/hooks/use-timezone";
import { useChannelType } from "@/hooks/use-channel-type";
import { useDebounced } from "@/hooks/use-debounced";
import { resolveUrl } from "@/lib/utils";
import { fetchAllRows } from "@/utils/fetch-all";
import { count, saveFile, tableDay, toCsv } from "@/utils/table-format";

const PER_PAGE = 20;

interface Listener {
  id: string;
  fullName?: string;
  phone?: string;
  operator?: string;
  avatar?: string | null;
  countryName?: string;
  isBlocked?: boolean;
  createdAt?: string;
  messageCount?: number;
  callCount?: number;
  voteCount?: number;
}

interface Filters {
  country: string;
  status: string;
}
const NO_FILTERS: Filters = { country: "", status: "" };

export const initialsOf = (name?: string) =>
  (name || "")
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .join("")
    .slice(0, 2)
    .toUpperCase() || "L";

function FilterDialog({ value, withCountry, onApply, onClose }: { value: Filters; withCountry: boolean; onApply: (f: Filters) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(value);
  const { data } = useGetCountriesQuery(undefined, { skip: !withCountry });
  const countries: { _id?: string; id?: string; name: string }[] = data?.data ?? [];
  const active = Object.values(value).some(Boolean);
  return (
    <VaDialog
      title="Filter"
      size="sm"
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault();
        onApply(draft);
      }}
      footer={
        <>
          <DialogCancel onClick={active ? () => onApply(NO_FILTERS) : onClose}>{active ? "Clear filters" : "Cancel"}</DialogCancel>
          <DialogConfirm type="submit">Filter</DialogConfirm>
        </>
      }
    >
      {withCountry && (
        <Field label="Country">
          <SelectInput value={draft.country} onChange={(e) => setDraft((d) => ({ ...d, country: e.target.value }))}>
            <option value="">All countries</option>
            {countries.map((c) => (
              <option key={c._id ?? c.id} value={c._id ?? c.id}>{c.name}</option>
            ))}
          </SelectInput>
        </Field>
      )}
      <Field label="Status">
        <SelectInput value={draft.status} onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value }))}>
          <option value="">All</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </SelectInput>
      </Field>
    </VaDialog>
  );
}

export default function CrmContent() {
  const timezone = useTimezone();
  const role = useRole();
  const { isPollChannel } = useChannelType();
  const showCountry = role === "super_admin";
  const masked = role !== "super_admin";

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [pg, setPg] = useState(1);
  const [viewerImage, setViewerImage] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const term = useDebounced(search.trim());

  const scope = {
    search: term || undefined,
    isActive: filters.status || undefined,
    country: filters.country || undefined,
  };
  const { data, isLoading, isError, isFetching } = useGetListenersQuery({ page: pg, limit: PER_PAGE, ...scope });
  const { data: kpiData } = useGetStatementKPIsQuery({}, { skip: isPollChannel });
  const [loadListeners] = useLazyGetListenersQuery();

  const rows: Listener[] = data?.data ?? [];
  const meta = data?.meta;
  const total: number = meta?.total ?? 0;
  const pages: number = meta?.totalPage ?? 1;
  const people = isPollChannel ? "voters" : "listeners";
  const columns = 7 + (isPollChannel ? 0 : 1) + (showCountry ? 1 : 0);

  const note = [
    meta?.activeTotal !== undefined ? `${count(meta.activeTotal)} active` : "",
    meta?.inactiveTotal !== undefined ? `${count(meta.inactiveTotal)} inactive` : "",
    !isPollChannel && kpiData?.data?.totalMessages !== undefined ? `${count(kpiData.data.totalMessages)} messages in all` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const download = async () => {
    setExporting(true);
    try {
      const { rows: all, cut } = await fetchAllRows<Listener>((page, limit) => loadListeners({ page, limit, ...scope }).unwrap());
      if (!all.length) {
        toast.info("There is nothing to download for this search.");
        return;
      }
      const head = ["S/N", "Name", "Phone", "Operator", ...(isPollChannel ? ["Poll votes"] : ["Messages", "Calls"]), ...(showCountry ? ["Country"] : []), "Status", "Registered"];
      const body = all.map((l, i) => [
        i + 1,
        l.fullName,
        l.phone,
        l.operator,
        ...(isPollChannel ? [l.voteCount ?? 0] : [l.messageCount ?? 0, l.callCount ?? 0]),
        ...(showCountry ? [l.countryName] : []),
        l.isBlocked ? "Inactive" : "Active",
        tableDay(l.createdAt, timezone),
      ]);
      saveFile(toCsv([head, ...body]), `${people}.csv`);
      if (cut) toast.warning("The list is very long. Only the first part was downloaded; narrow the search for the rest.");
      else toast.success("CRM data downloaded.");
    } catch {
      toast.error("The download didn't work. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  // A masked role can only match a number by what it can see, or by the whole number
  const numberHint = masked && /^\+?[\d\s]+$/.test(term) ? " Numbers are partly hidden for you: search by the full number, its first 4 digits or its last 3." : "";

  return (
    <>
      <PageHeading note={note || undefined} />
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPg(1); }} placeholder="Name, phone or country" />
        <FilterButton onClick={() => setFiltering(true)} active={[filters.country, filters.status].filter(Boolean).length} />
        <DownloadButton onClick={download} loading={exporting} disabled={!rows.length} label="Download CRM data" />
      </PageTools>

      <TableWrap stickyActions>
        <table className="min-w-[900px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Name</th>
              <th>Phone</th>
              {isPollChannel ? (
                <th>Poll votes</th>
              ) : (
                <>
                  <th>Messages</th>
                  <th>Calls</th>
                </>
              )}
              {showCountry && <th>Country</th>}
              <th>Status</th>
              <th>Registered</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.id}>
                <td>{(pg - 1) * PER_PAGE + i + 1}</td>
                <td>
                  <span className="flex items-center gap-2.5">
                    {row.avatar ? (
                      <button type="button" aria-label="View picture" className="rounded-full" onClick={() => setViewerImage(resolveUrl(row.avatar) || null)}>
                        <Avatar src={row.avatar} initials={initialsOf(row.fullName)} />
                      </button>
                    ) : (
                      <Avatar initials={initialsOf(row.fullName)} />
                    )}
                    <span className="whitespace-nowrap">{row.fullName || "—"}</span>
                  </span>
                </td>
                <td className="whitespace-nowrap">{row.phone || "—"}</td>
                {isPollChannel ? (
                  <td>{count(row.voteCount ?? 0)}</td>
                ) : (
                  <>
                    <td>{count(row.messageCount)}</td>
                    <td>{count(row.callCount)}</td>
                  </>
                )}
                {showCountry && <td>{row.countryName || "—"}</td>}
                <td><StateBadge on={!row.isBlocked}>{row.isBlocked ? "Inactive" : "Active"}</StateBadge></td>
                <td className="whitespace-nowrap">{tableDay(row.createdAt, timezone)}</td>
                <td>
                  <IconAction kind="view" label={`View ${row.fullName || row.phone || "listener"}`} href={`/crm/${row.id}`} />
                </td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={columns}>{isLoading ? `Loading ${people}…` : isError ? `The ${people} could not be loaded. Please try again.` : `No ${people} found.${numberHint}`}</EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={pg} totalPages={pages} totalItems={total} itemLabel={people} setPg={setPg} shown={rows.length} />

      {filtering && (
        <FilterDialog
          value={filters}
          withCountry={showCountry}
          onClose={() => setFiltering(false)}
          onApply={(f) => { setFilters(f); setPg(1); setFiltering(false); }}
        />
      )}
      <ImageModal src={viewerImage} onClose={() => setViewerImage(null)} />
    </>
  );
}
