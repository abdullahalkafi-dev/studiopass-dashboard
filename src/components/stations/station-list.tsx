"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { EditStationModal } from "@/components/modals/edit-station-modal";
import { ViewStationDetailsModal, type StationDetails } from "@/components/modals/view-station-details-modal";
import { Avatar } from "@/components/shared/section-header";
import { TablePagination } from "@/components/shared/table-pagination";
import { ConfirmDialog } from "@/components/users/confirm-dialog";
import { useCountries, usePartners } from "@/components/users/form-parts";
import { CHANNEL_TYPES, initialsOf } from "@/components/users/staff";
import type { StationCategory } from "@/components/users/station-form";
import { DialogCancel, DialogConfirm, Field, SelectInput, VaDialog } from "@/components/va/dialog";
import { PageTools } from "@/components/va/page-frame";
import { SearchSelect } from "@/components/va/pickers";
import { EmptyRow, IconAction, RowActions, TableWrap, ToneBadge } from "@/components/va/pieces";
import { DownloadButton, FilterButton, PrimaryAction, SearchBox } from "@/components/va/toolbar";
import { useRole } from "@/contexts/role-context";
import { stationApi, useDeactivateStationMutation, useGetStationsQuery, useReactivateStationMutation } from "@/features/station/stationApi";
import { useDebounced } from "@/hooks/use-debounced";
import { useTimezone } from "@/hooks/use-timezone";
import { useAppDispatch } from "@/store/hooks";
import { allPages } from "@/utils/fetch-all";
import { saveFile, tableDay, toCsv } from "@/utils/table-format";

const PER_PAGE = 10;

const TEXT = {
  radio: { noun: "station", many: "radio stations", create: "Create radio station", path: "/station-management/radio" },
  tv: { noun: "station", many: "TV stations", create: "Create TV station", path: "/station-management/tv" },
  channel: { noun: "channel", many: "channels", create: "Create channel", path: "/station-management/channels" },
};

interface StationRow extends StationDetails {
  channelType?: string | null;
  country?: { name?: string } | null;
  partner?: { name?: string } | null;
  isActive: boolean;
  createdAt: string;
}

interface Filters {
  isActive: string;
  country: string;
  partner: string;
}
const NO_FILTERS: Filters = { isActive: "", country: "", partner: "" };

export const channelTypeLabel = (type?: string | null) => CHANNEL_TYPES.find((t) => t.value === type)?.label ?? "—";

function FilterDialog({ value, onApply, onClose }: { value: Filters; onApply: (f: Filters) => void; onClose: () => void }) {
  const isSuper = useRole() === "super_admin";
  const [draft, setDraft] = useState(value);
  const { countries } = useCountries();
  const { partners, loading } = usePartners(draft.country, !isSuper);
  const active = Object.values(value).some(Boolean);
  const set = (patch: Partial<Filters>) => setDraft((d) => ({ ...d, ...patch }));
  return (
    <VaDialog
      title="Filter"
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
      <Field label="Status">
        <SelectInput value={draft.isActive} onChange={(e) => set({ isActive: e.target.value })}>
          <option value="">All</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </SelectInput>
      </Field>
      {isSuper && (
        <>
          <Field label="Country">
            <SelectInput value={draft.country} onChange={(e) => set({ country: e.target.value, partner: "" })}>
              <option value="">All countries</option>
              {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </SelectInput>
          </Field>
          <Field label="Partner" htmlFor="station-partner">
            <SearchSelect id="station-partner" value={draft.partner} onChange={(partner) => set({ partner })} options={partners.map((p) => ({ value: p.id, label: p.name }))} loading={loading} />
          </Field>
        </>
      )}
    </VaDialog>
  );
}

/** Radio stations, TV stations and channels are the same list with a different category. */
export function StationList({ category }: { category: StationCategory }) {
  const text = TEXT[category];
  const isChannel = category === "channel";
  const isSuper = useRole() === "super_admin";
  const timezone = useTimezone();
  const dispatch = useAppDispatch();

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [filtering, setFiltering] = useState(false);
  const [open, setOpen] = useState<{ kind: "view" | "edit" | "toggle"; row: StationRow } | null>(null);
  const [downloading, setDownloading] = useState(false);
  const term = useDebounced(search.trim());

  const scope = {
    category,
    search: term || undefined,
    isActive: filters.isActive || undefined,
    country: filters.country || undefined,
    partner: filters.partner || undefined,
  };
  const { data, isLoading, isFetching, isError } = useGetStationsQuery({ ...scope, page, limit: PER_PAGE });
  const rows: StationRow[] = data?.data ?? [];
  const [disable] = useDeactivateStationMutation();
  const [enable] = useReactivateStationMutation();
  const columns = 7 + Number(isChannel) + (isSuper ? 2 : 0);

  const download = async () => {
    setDownloading(true);
    try {
      const all = await allPages<StationRow>((p, limit) => dispatch(stationApi.endpoints.getStations.initiate({ ...scope, page: p, limit }, { subscribe: false, forceRefetch: true })).unwrap());
      if (!all.length) return void toast.info("There is nothing to download for this search.");
      saveFile(
        toCsv([
          ["Name", "Code", ...(isChannel ? ["Type"] : []), "Partner", "Country", "Admin", "Contact email", "Status", "Created date"],
          ...all.map((s) => [s.name, s.stationCode, ...(isChannel ? [channelTypeLabel(s.channelType)] : []), s.partner?.name, s.country?.name, s.adminUser?.fullName, s.adminUser?.email, s.isActive ? "Active" : "Inactive", tableDay(s.createdAt, timezone)]),
        ]),
        `${text.many.toLowerCase().replace(/ /g, "-")}.csv`,
      );
      toast.success("List downloaded.");
    } catch {
      toast.error("The download didn't work. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  const row = open?.row;
  const details = row && { ...row, partnerName: row.partner?.name, countryName: row.country?.name };
  const close = () => setOpen(null);

  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Name or code" />
        <FilterButton onClick={() => setFiltering(true)} active={Object.values(filters).filter(Boolean).length} />
        <DownloadButton onClick={download} loading={downloading} disabled={!rows.length} label="Download list" />
        <PrimaryAction href={`${text.path}/create`}>{text.create}</PrimaryAction>
      </PageTools>

      {/* Several actions would cover most of a phone screen if they stayed pinned */}
      <TableWrap stickyActions>
        <table className={isSuper ? "min-w-[1040px]" : "min-w-[820px]"} aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>{isChannel ? "Channel" : "Station"}</th>
              <th>Code</th>
              {isChannel && <th>Type</th>}
              {isSuper && <th>Partner</th>}
              {isSuper && <th>Country</th>}
              <th>Contact email</th>
              <th>Created date</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s, i) => (
              <tr key={s.id}>
                <td>{(page - 1) * PER_PAGE + i + 1}</td>
                <td>
                  <span className="flex items-center gap-2.5">
                    <Avatar src={s.logo} initials={initialsOf(s.name)} />
                    {isChannel ? (
                      <Link href={`${text.path}/${s.id}`} className="min-w-[110px] font-medium text-link hover:underline">{s.name}</Link>
                    ) : (
                      <span className="min-w-[110px] font-medium">{s.name}</span>
                    )}
                  </span>
                </td>
                <td className="whitespace-nowrap">{s.stationCode}</td>
                {isChannel && <td className="whitespace-nowrap">{channelTypeLabel(s.channelType)}</td>}
                {isSuper && <td>{s.partner?.name || "—"}</td>}
                {isSuper && <td>{s.country?.name || "—"}</td>}
                <td className="[overflow-wrap:anywhere]">{s.adminUser?.email || "—"}</td>
                <td className="whitespace-nowrap">{tableDay(s.createdAt, timezone)}</td>
                <td><ToneBadge tone={s.isActive ? "ok" : "off"}>{s.isActive ? "Active" : "Inactive"}</ToneBadge></td>
                <td>
                  <RowActions>
                    <IconAction kind="view" label={`View ${s.name}`} onClick={() => setOpen({ kind: "view", row: s })} />
                    <IconAction kind="edit" label={`Edit ${s.name}`} onClick={() => setOpen({ kind: "edit", row: s })} />
                    <IconAction kind={s.isActive ? "disable" : "enable"} label={`${s.isActive ? "Disable" : "Enable"} ${s.name}`} onClick={() => setOpen({ kind: "toggle", row: s })} />
                  </RowActions>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={columns}>
                {isLoading ? "Loading…" : isError ? "The list could not be loaded. Please try again." : term || Object.values(filters).some(Boolean) ? `No ${text.many} match this search.` : `No ${text.many} yet.`}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={data?.meta?.totalPage ?? 1} totalItems={data?.meta?.total ?? 0} itemLabel={text.many} setPg={setPage} shown={rows.length} />

      {filtering && <FilterDialog value={filters} onClose={() => setFiltering(false)} onApply={(f) => { setFilters(f); setPage(1); setFiltering(false); }} />}
      {open?.kind === "view" && details && <ViewStationDetailsModal station={details} onClose={close} />}
      {open?.kind === "edit" && details && <EditStationModal station={details} onClose={close} />}
      {open?.kind === "toggle" && row && (
        <ConfirmDialog
          title={`${row.isActive ? "Disable" : "Enable"} ${text.noun}`}
          action={row.isActive ? "Disable" : "Enable"}
          danger={row.isActive}
          done={`${row.name} is now ${row.isActive ? "inactive" : "active"}.`}
          run={() => (row.isActive ? disable : enable)(row.id).unwrap()}
          onClose={close}
        >
          <p>{row.isActive ? "Disable" : "Enable"} <b className="font-semibold">{row.name}</b>?</p>
          <p className="text-muted-foreground">
            {row.isActive ? `The ${text.noun} becomes inactive until you enable it again. Nothing is deleted.` : `The ${text.noun} becomes active again.`}
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
