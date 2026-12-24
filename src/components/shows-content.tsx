"use client";

import { useMemo, useState } from "react";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { TablePagination } from "@/components/shared/table-pagination";
import { AssignPresenterDialog, EditShowDialog } from "@/components/shows/show-form";
import { airStates, ToggleShowDialog, type AirState } from "@/components/shows/show-state";
import { CATEGORY_LABEL, idOf } from "@/components/users/staff";
import { DialogCancel, DialogConfirm, Field, SelectInput, VaDialog } from "@/components/va/dialog";
import { PageTools } from "@/components/va/page-frame";
import { SearchSelect } from "@/components/va/pickers";
import { AirBadge, DayPills, EmptyRow, IconAction, RowActions, TableWrap, WEEK } from "@/components/va/pieces";
import { DownloadButton, FilterButton, PrimaryAction, SearchBox } from "@/components/va/toolbar";
import { useRole } from "@/contexts/role-context";
import { useGetEveryShowQuery, type ShowResponse } from "@/features/show/showApi";
import { useTimezone } from "@/hooks/use-timezone";
import { useAppSelector } from "@/store/hooks";
import { saveFile, tableDay, toCsv } from "@/utils/table-format";

const PER_PAGE = 10;
const STATES: AirState[] = ["On air", "Up next", "Active", "Disabled"];
const NO_PRESENTER = "none";

interface Filters {
  station: string;
  presenter: string;
  state: string;
}
const NO_FILTERS: Filters = { station: "", presenter: "", state: "" };

const uniqueOptions = (pairs: [string, string][]) => [...new Map(pairs.filter(([id]) => id)).entries()].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));

function FilterDialog({ value, shows, withStation, onApply, onClose }: { value: Filters; shows: ShowResponse[]; withStation: boolean; onApply: (f: Filters) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(value);
  const active = Object.values(value).some(Boolean);
  const set = (patch: Partial<Filters>) => setDraft((d) => ({ ...d, ...patch }));
  const stations = uniqueOptions(shows.map((s) => [idOf(s.station), s.station?.name ?? ""]));
  const presenters = uniqueOptions(shows.filter((s) => !draft.station || idOf(s.station) === draft.station).map((s) => [idOf(s.presenter), s.presenter?.fullName ?? ""]));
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
      {withStation && (
        <Field label="Station" htmlFor="shows-station">
          <SearchSelect id="shows-station" value={draft.station} onChange={(station) => set({ station, presenter: "" })} options={stations} />
        </Field>
      )}
      <Field label="Presenter" htmlFor="shows-presenter">
        <SearchSelect id="shows-presenter" value={draft.presenter} onChange={(presenter) => set({ presenter })} options={[{ value: NO_PRESENTER, label: "No presenter" }, ...presenters]} />
      </Field>
      <Field label="Status">
        <SelectInput value={draft.state} onChange={(e) => set({ state: e.target.value })}>
          <option value="">All</option>
          {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
        </SelectInput>
      </Field>
    </VaDialog>
  );
}

export default function ShowsContent() {
  const role = useRole();
  const timezone = useTimezone();
  const ownStation = useAppSelector((s) => idOf(s.auth.user?.stationId));
  const withStation = role === "super_admin" || role === "partner_admin";
  const canEdit = withStation || role === "station_admin";
  const { data, isLoading, isFetching, isError } = useGetEveryShowQuery({ station: withStation ? undefined : ownStation || undefined });

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [filtering, setFiltering] = useState(false);
  const [open, setOpen] = useState<{ kind: "edit" | "assign" | "toggle"; show: ShowResponse } | null>(null);

  const shows = useMemo(() => data ?? [], [data]);
  const states = useMemo(() => airStates(shows, timezone), [shows, timezone]);
  const stateOf = (s: ShowResponse) => states.get(idOf(s)) ?? "Active";
  const term = search.trim().toLowerCase();
  const found = shows.filter(
    (s) =>
      (!term || `${s.name} ${s.presenter?.fullName ?? ""}`.toLowerCase().includes(term)) &&
      (!filters.station || idOf(s.station) === filters.station) &&
      (!filters.presenter || (filters.presenter === NO_PRESENTER ? !s.presenter : idOf(s.presenter) === filters.presenter)) &&
      (!filters.state || stateOf(s) === filters.state),
  );
  const pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
  const current = Math.min(page, pages);
  const rows = found.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const stationText = (s: ShowResponse) => [s.station?.name, CATEGORY_LABEL[s.station?.category ?? ""]].filter(Boolean).join(" · ") || "—";
  const columns = 8 + Number(withStation);
  const close = () => setOpen(null);

  const download = () => {
    saveFile(
      toCsv([
        ["Show name", "Presenter", "Start time", "End time", "Days", "Station", "Status", "Created date"],
        ...found.map((s) => [s.name, s.presenter?.fullName, s.startTime, s.endTime, WEEK.filter((d) => s.days.includes(d.key)).map((d) => d.name).join(", "), s.station?.name, stateOf(s), tableDay(s.createdAt, timezone)]),
      ]),
      "shows.csv",
    );
    toast.success("List downloaded.");
  };

  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Show name or presenter" />
        <FilterButton onClick={() => setFiltering(true)} active={Object.values(filters).filter(Boolean).length} />
        <DownloadButton onClick={download} disabled={!found.length} label="Download list" />
        {canEdit && <PrimaryAction href="/station-management/shows/create">Add show</PrimaryAction>}
      </PageTools>

      {/* Several actions would cover most of a phone screen if they stayed pinned */}
      <TableWrap stickyActions>
        <table className={withStation ? "min-w-[1080px]" : "min-w-[920px]"} aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Show name</th>
              <th>Presenter</th>
              <th>Start time</th>
              <th>End time</th>
              <th>Day of show</th>
              {withStation && <th>Station</th>}
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s, i) => (
              <tr key={idOf(s)}>
                <td>{(current - 1) * PER_PAGE + i + 1}</td>
                <td className="min-w-[130px]">{s.name}</td>
                <td>{s.presenter?.fullName || "—"}</td>
                <td>{s.startTime}</td>
                <td>{s.endTime}</td>
                <td><DayPills days={s.days} /></td>
                {withStation && <td>{stationText(s)}</td>}
                <td><AirBadge state={stateOf(s)} /></td>
                <td>
                  <RowActions>
                    <IconAction kind="view" label={`View ${s.name}`} href={`/station-management/shows/${idOf(s)}`} />
                    {canEdit && (
                      <>
                        <IconAction kind="edit" label={`Edit ${s.name}`} onClick={() => setOpen({ kind: "edit", show: s })} />
                        <IconAction icon={<UserPlus size={17} strokeWidth={1.8} />} label={`Assign a presenter to ${s.name}`} onClick={() => setOpen({ kind: "assign", show: s })} />
                        <IconAction kind={s.status === "Inactive" ? "enable" : "disable"} label={`${s.status === "Inactive" ? "Enable" : "Disable"} ${s.name}`} onClick={() => setOpen({ kind: "toggle", show: s })} />
                      </>
                    )}
                  </RowActions>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={columns}>{isLoading ? "Loading shows…" : isError ? "The shows could not be loaded. Please try again." : shows.length ? "No shows match this search." : "No shows yet."}</EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={current} totalPages={pages} totalItems={found.length} itemLabel="shows" setPg={(fn) => setPage(fn(current))} shown={rows.length} />

      {filtering && <FilterDialog value={filters} shows={shows} withStation={withStation} onClose={() => setFiltering(false)} onApply={(f) => { setFilters(f); setPage(1); setFiltering(false); }} />}
      {open?.kind === "edit" && <EditShowDialog show={open.show} onClose={close} />}
      {open?.kind === "assign" && <AssignPresenterDialog show={open.show} onClose={close} />}
      {open?.kind === "toggle" && <ToggleShowDialog show={open.show} onClose={close} />}
    </>
  );
}
