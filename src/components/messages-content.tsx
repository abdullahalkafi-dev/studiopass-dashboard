"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Inbox } from "@/components/messages/inbox";
import { ListenerAvatar, MessageLine, MessageStatus, realName, STATUS_OPTIONS, type ChatMessage } from "@/components/messages/parts";
import { TablePagination } from "@/components/shared/table-pagination";
import { DialogCancel, DialogConfirm, Field, SelectInput, VaDialog } from "@/components/va/dialog";
import { PageTools } from "@/components/va/page-frame";
import { SearchSelect, ShowPicker } from "@/components/va/pickers";
import { EmptyRow, IconAction, TableWrap } from "@/components/va/pieces";
import { DownloadButton, FilterButton, SearchBox } from "@/components/va/toolbar";
import { useRole } from "@/contexts/role-context";
import { useGetCountriesQuery } from "@/features/country/countryApi";
import { useGetMessagesQuery, useLazyExportMessagesQuery } from "@/features/message/messageApi";
import { useGetStationsQuery } from "@/features/station/stationApi";
import { useDebounced } from "@/hooks/use-debounced";
import { useTimezone } from "@/hooks/use-timezone";
import { useAppSelector } from "@/store/hooks";
import { saveFile, tableDate } from "@/utils/table-format";

interface Filters {
  country: string;
  station: string;
  show: string;
  status: string;
}
const NO_FILTERS: Filters = { country: "", station: "", show: "", status: "" };
const PER_PAGE = 10;

function FilterDialog({ value, withCountry, partnerId, onApply, onClose }: { value: Filters; withCountry: boolean; partnerId?: string; onApply: (f: Filters) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(value);
  const active = Object.values(value).some(Boolean);
  const { data: countriesRes } = useGetCountriesQuery(undefined, { skip: !withCountry });
  // These two lists name the id "id", older answers "_id"
  const countries: { id?: string; _id?: string; name: string }[] = countriesRes?.data ?? [];
  const { data: stationsRes, isFetching } = useGetStationsQuery({ country: draft.country || undefined, partner: partnerId, limit: 100 });
  const stations: { id?: string; _id?: string; name: string; stationCode?: string }[] = Array.isArray(stationsRes?.data) ? stationsRes.data : (stationsRes?.data?.stations ?? []);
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
      {withCountry && (
        <Field label="Country">
          <SelectInput value={draft.country} onChange={(e) => setDraft((d) => ({ ...d, country: e.target.value, station: "", show: "" }))}>
            <option value="">All countries</option>
            {countries.map((c) => (
              <option key={c.id ?? c._id} value={c.id ?? c._id}>{c.name}</option>
            ))}
          </SelectInput>
        </Field>
      )}
      <Field label="Station" htmlFor="messages-station">
        <SearchSelect
          id="messages-station"
          value={draft.station}
          onChange={(station) => setDraft((d) => ({ ...d, station, show: "" }))}
          options={stations.map((s) => ({ value: s.id ?? s._id ?? "", label: s.name, hint: s.stationCode }))}
          loading={isFetching}
        />
      </Field>
      <Field label="Show" htmlFor="messages-show">
        <ShowPicker id="messages-show" value={draft.show} station={draft.station} onChange={(show) => setDraft((d) => ({ ...d, show }))} />
      </Field>
      <Field label="Status">
        <SelectInput value={draft.status} onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value }))}>
          <option value="">All</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </SelectInput>
      </Field>
    </VaDialog>
  );
}

function MessagesTable() {
  const role = useRole();
  const timezone = useTimezone();
  const partnerId = useAppSelector((s) => (role === "partner_admin" ? s.auth.user?.partnerId : undefined));
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [page, setPage] = useState(1);
  const term = useDebounced(search.trim());

  const { data, isLoading, isError, isFetching } = useGetMessagesQuery({
    stationId: filters.station || undefined,
    country: filters.country || undefined,
    show: filters.show || undefined,
    status: filters.status || undefined,
    search: term || undefined,
    page,
    limit: PER_PAGE,
  });
  const rows: ChatMessage[] = data?.data ?? [];
  const total: number = data?.meta?.total ?? rows.length;
  const pages: number = data?.meta?.totalPage ?? 1;

  const [exportMessages, { isFetching: exporting }] = useLazyExportMessagesQuery();
  const download = async () => {
    try {
      const csv = String(
        await exportMessages({
          stationId: filters.station || undefined,
          country: filters.country || undefined,
          show: filters.show || undefined,
          status: filters.status || undefined,
          search: term || undefined,
        }).unwrap(),
      );
      if (csv.trim().split("\n").length <= 1) {
        toast.info("There is nothing to download.");
        return;
      }
      saveFile(csv, "messages.csv");
      toast.success("Messages downloaded.");
    } catch {
      toast.error("The download didn't work. Please try again.");
    }
  };

  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Message or phone" />
        <FilterButton onClick={() => setFiltering(true)} active={Object.values(filters).filter(Boolean).length} />
        <DownloadButton onClick={download} loading={exporting} disabled={!rows.length} label="Download messages" />
      </PageTools>

      <TableWrap stickyActions>
        <table className="min-w-[1040px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Received</th>
              <th>Listener</th>
              <th>Message</th>
              <th>Station</th>
              <th>Show</th>
              <th>Operator</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m, i) => {
              const name = realName(m.senderName);
              return (
                <tr key={m.id}>
                  <td>{(page - 1) * PER_PAGE + i + 1}</td>
                  <td className="whitespace-nowrap">{tableDate(m.createdAt, timezone)}</td>
                  <td>
                    <span className="flex items-center gap-2.5 whitespace-nowrap">
                      <ListenerAvatar name={name} src={m.userAvatar} />
                      <span>
                        {name && <span className="block">{name}</span>}
                        <span className={name ? "block text-xs text-muted-foreground" : ""}>{m.msisdn || "—"}</span>
                      </span>
                    </span>
                  </td>
                  <td className="min-w-[220px]"><MessageLine msg={m} /></td>
                  <td>{(typeof m.stationId === "object" && m.stationId?.name) || "—"}</td>
                  <td>{m.showName || "—"}</td>
                  <td>{m.operator || "—"}</td>
                  <td><MessageStatus status={m.status} /></td>
                  <td><IconAction kind="view" label="View message" href={`/messages/${m.id}`} /></td>
                </tr>
              );
            })}
            {!rows.length && <EmptyRow colSpan={9}>{isLoading ? "Loading messages…" : isError ? "Messages could not be loaded. Please try again." : "No messages found."}</EmptyRow>}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={pages} totalItems={total} itemLabel="messages" setPg={setPage} shown={rows.length} />

      {filtering && (
        <FilterDialog
          value={filters}
          withCountry={role === "super_admin"}
          partnerId={partnerId}
          onClose={() => setFiltering(false)}
          onApply={(f) => { setFilters(f); setPage(1); setFiltering(false); }}
        />
      )}
    </>
  );
}

/** Station staff answer listeners in a live inbox; the admins above them get a list of all messages. */
export default function MessagesContent() {
  const role = useRole();
  const stationId = useAppSelector((s) => s.auth.user?.stationId);
  return role === "station_admin" || role === "media_station" ? <Inbox stationId={stationId ?? ""} /> : <MessagesTable />;
}
