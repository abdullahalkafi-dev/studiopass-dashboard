"use client";

import { useState } from "react";
import { TablePagination } from "@/components/shared/table-pagination";
import { PageTools } from "@/components/va/page-frame";
import { EmptyRow, IconAction, RowActions, TableWrap } from "@/components/va/pieces";
import { FilterButton, PrimaryAction, SearchBox } from "@/components/va/toolbar";
import { useGetPollsQuery } from "@/features/poll/pollApi";
import { useDebounced } from "@/hooks/use-debounced";
import { usePollAccess } from "@/hooks/use-poll-access";
import { count, tableDate } from "@/utils/table-format";
import { ClosePollDialog, EditPollDialog, type PollTarget } from "./poll-actions";
import { ListFilterDialog, ListSummary, NO_LIST_FILTERS, StatusCell, activeFilters, useStationZone, type ListFilters, type StationRef } from "./shared";

export interface StationPoll {
  _id: string;
  question: string;
  station?: StationRef;
  show?: { name?: string };
  options?: { label: string; votes: number; imageUrl?: string | null; image?: string | null }[];
  status: string;
  totalVotes?: number;
  createdAt?: string;
  expiresAt?: string | null;
}

const PER_PAGE = 10;
const VOTE_SAMPLE = 100;
const STATES = [["active", "Active"], ["completed", "Completed"], ["draft", "Draft"]] as const;

/** Question polls of Radio and TV stations. `ownStation` limits the list for station staff. */
export function StationPollsList({ ownStation }: { ownStation?: string }) {
  const { canCreateQuickPoll: canManage } = usePollAccess();
  const zoneOf = useStationZone();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<ListFilters>(NO_LIST_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [editing, setEditing] = useState<PollTarget | null>(null);
  const [closing, setClosing] = useState<PollTarget | null>(null);
  const [page, setPage] = useState(1);
  const term = useDebounced(search.trim());

  const station = ownStation || filters.station || undefined;
  const { data, isLoading, isError, isFetching } = useGetPollsQuery({ page, limit: PER_PAGE, status: filters.status || undefined, station, search: term || undefined });
  const { data: sample } = useGetPollsQuery({ page: 1, limit: VOTE_SAMPLE, station });
  const { data: activeData } = useGetPollsQuery({ page: 1, limit: 1, status: "active", station });

  const rows: StationPoll[] = data?.data ?? [];
  const everyTotal: number = sample?.meta?.total ?? 0;
  const activeTotal: number = activeData?.meta?.total ?? 0;
  const votes = ((sample?.data ?? []) as StationPoll[]).reduce((sum, p) => sum + (p.totalVotes ?? 0), 0);
  const filtered = !!(term || filters.status || filters.station);

  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
        <FilterButton onClick={() => setFiltering(true)} active={activeFilters(filters)} />
        {canManage && <PrimaryAction href="/campaigns/polls/create">Create Poll</PrimaryAction>}
      </PageTools>

      <TableWrap stickyActions>
        <table className="min-w-[980px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Poll question</th>
              <th>Options</th>
              <th>Station</th>
              <th>Status</th>
              <th>Total votes</th>
              <th>Created</th>
              <th>Expires</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p, i) => {
              const target = { id: p._id, text: p.question };
              return (
                <tr key={p._id}>
                  <td>{(page - 1) * PER_PAGE + i + 1}</td>
                  <td className="min-w-[200px]">{p.question}</td>
                  <td>{p.options?.length ?? 0}</td>
                  <td>{p.station?.name || "—"}</td>
                  <td><StatusCell status={p.status} /></td>
                  <td>{count(p.totalVotes ?? 0)}</td>
                  <td className="whitespace-nowrap" title={zoneOf(p.station)}>{tableDate(p.createdAt, zoneOf(p.station))}</td>
                  <td className="whitespace-nowrap" title={zoneOf(p.station)}>{p.expiresAt ? tableDate(p.expiresAt, zoneOf(p.station)) : "No expiry"}</td>
                  <td>
                    <RowActions>
                      <IconAction kind="view" label="View poll" href={`/campaigns/polls/${p._id}`} />
                      {canManage && <IconAction kind="edit" label="Edit poll" onClick={() => setEditing(target)} />}
                      {canManage && p.status === "active" && <IconAction kind="disable" label="Close poll" onClick={() => setClosing(target)} />}
                    </RowActions>
                  </td>
                </tr>
              );
            })}
            {!rows.length && (
              <EmptyRow colSpan={9}>{isLoading ? "Loading polls…" : isError ? "Polls could not be loaded. Please try again." : filtered ? "No polls match." : "No polls yet."}</EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={data?.meta?.totalPage ?? 1} totalItems={data?.meta?.total ?? 0} itemLabel="polls" setPg={setPage} shown={rows.length} />
      {everyTotal > 0 && (
        <ListSummary items={[`${count(activeTotal)} active`, `${count(everyTotal - activeTotal)} not active`, `${count(votes)} votes${everyTotal > VOTE_SAMPLE ? ` in the latest ${VOTE_SAMPLE} polls` : ""}`]} />
      )}

      {filtering && (
        <ListFilterDialog
          value={filters}
          stationLabel={ownStation ? undefined : "Station"}
          statuses={STATES}
          onClose={() => setFiltering(false)}
          onApply={(f) => { setFilters(f); setPage(1); setFiltering(false); }}
        />
      )}
      {editing && <EditPollDialog kind="station" poll={editing} onClose={() => setEditing(null)} />}
      {closing && <ClosePollDialog kind="station" poll={closing} onClose={() => setClosing(null)} />}
    </>
  );
}
