"use client";

import { useState } from "react";
import { TablePagination } from "@/components/shared/table-pagination";
import { PageTools } from "@/components/va/page-frame";
import { EmptyRow, IconAction, RowActions, TableWrap } from "@/components/va/pieces";
import { FilterButton, PrimaryAction, SearchBox } from "@/components/va/toolbar";
import { useGetChannelPollsQuery } from "@/features/channelPoll/channelPollApi";
import { useDebounced } from "@/hooks/use-debounced";
import { usePollAccess } from "@/hooks/use-poll-access";
import { count, tableDate } from "@/utils/table-format";
import { ClosePollDialog, EditPollDialog, type PollTarget } from "./poll-actions";
import { DateText, ListFilterDialog, ListSummary, NO_LIST_FILTERS, StatusCell, activeFilters, idOf, useStationZone, type ListFilters, type StationRef } from "./shared";

export interface ChannelPoll {
  _id: string;
  id?: string;
  title: string;
  description?: string;
  station?: StationRef;
  categories?: { name: string }[];
  billingMode?: string;
  creditCost?: number;
  status: string;
  totalVotes?: number;
  startDate?: string;
  endDate?: string;
}

export const voteCost = (p: Pick<ChannelPoll, "billingMode" | "creditCost">) =>
  p.billingMode === "credits" ? `${p.creditCost || 1} credit${(p.creditCost || 1) === 1 ? "" : "s"}` : "Free";

const PER_PAGE = 10;
const VOTE_SAMPLE = 100;
const STATES = [["active", "Active"], ["scheduled", "Scheduled"], ["completed", "Completed"], ["draft", "Draft"]] as const;

/** Votes with categories and nominees, run by channels of type "polls". */
export function ChannelPollsList({ ownStation }: { ownStation?: string }) {
  const { canCreateChannelPoll: canManage } = usePollAccess();
  const zoneOf = useStationZone();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<ListFilters>(NO_LIST_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [editing, setEditing] = useState<PollTarget | null>(null);
  const [closing, setClosing] = useState<PollTarget | null>(null);
  const [page, setPage] = useState(1);
  const term = useDebounced(search.trim());

  const station = ownStation || filters.station || undefined;
  const { data, isLoading, isError, isFetching } = useGetChannelPollsQuery({ page, limit: PER_PAGE, status: filters.status || undefined, station, search: term || undefined });
  const { data: sample } = useGetChannelPollsQuery({ page: 1, limit: VOTE_SAMPLE, station });
  const { data: activeData } = useGetChannelPollsQuery({ page: 1, limit: 1, status: "active", station });
  const { data: doneData } = useGetChannelPollsQuery({ page: 1, limit: 1, status: "completed", station });

  const rows: ChannelPoll[] = Array.isArray(data?.data) ? data.data : [];
  const everyTotal: number = sample?.meta?.total ?? 0;
  const votes = ((sample?.data ?? []) as ChannelPoll[]).reduce((sum, p) => sum + (p.totalVotes ?? 0), 0);
  const filtered = !!(term || filters.status || filters.station);

  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
        <FilterButton onClick={() => setFiltering(true)} active={activeFilters(filters)} />
        {canManage && <PrimaryAction href="/channels/polls/create">Create Channel Poll</PrimaryAction>}
      </PageTools>

      <TableWrap stickyActions>
        <table className="min-w-[1080px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Poll title</th>
              <th>Channel</th>
              <th>Categories</th>
              <th>Cost per vote</th>
              <th>Status</th>
              <th>Total votes</th>
              <th>Starts</th>
              <th>Ends</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p, i) => {
              const id = idOf(p);
              const target = { id, text: p.title, description: p.description };
              return (
                <tr key={id}>
                  <td>{(page - 1) * PER_PAGE + i + 1}</td>
                  <td className="min-w-[180px]" title={p.description || undefined}>{p.title}</td>
                  <td>{p.station?.name || "—"}</td>
                  <td>{p.categories?.length ?? 0}</td>
                  <td>{voteCost(p)}</td>
                  <td><StatusCell status={p.status} /></td>
                  <td>{count(p.totalVotes ?? 0)}</td>
                  <td title={zoneOf(p.station)}><DateText>{tableDate(p.startDate, zoneOf(p.station))}</DateText></td>
                  <td title={zoneOf(p.station)}><DateText>{tableDate(p.endDate, zoneOf(p.station))}</DateText></td>
                  <td>
                    <RowActions>
                      <IconAction kind="view" label="View results" href={`/channels/polls/${id}`} />
                      {canManage && <IconAction kind="edit" label="Edit poll" onClick={() => setEditing(target)} />}
                      {canManage && p.status === "active" && <IconAction kind="disable" label="Close poll" onClick={() => setClosing(target)} />}
                    </RowActions>
                  </td>
                </tr>
              );
            })}
            {!rows.length && (
              <EmptyRow colSpan={10}>{isLoading ? "Loading channel polls…" : isError ? "Channel polls could not be loaded. Please try again." : filtered ? "No channel polls match." : "No channel polls yet."}</EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={data?.meta?.totalPage ?? 1} totalItems={data?.meta?.total ?? 0} itemLabel="polls" setPg={setPage} shown={rows.length} />
      {everyTotal > 0 && (
        <ListSummary
          items={[
            `${count(activeData?.meta?.total ?? 0)} active`,
            `${count(doneData?.meta?.total ?? 0)} completed`,
            `${count(votes)} votes${everyTotal > VOTE_SAMPLE ? ` in the latest ${VOTE_SAMPLE} polls` : ""}`,
          ]}
        />
      )}

      {filtering && (
        <ListFilterDialog
          value={filters}
          stationLabel={ownStation ? undefined : "Channel"}
          category="channel"
          statuses={STATES}
          onClose={() => setFiltering(false)}
          onApply={(f) => { setFilters(f); setPage(1); setFiltering(false); }}
        />
      )}
      {editing && <EditPollDialog kind="channel" poll={editing} onClose={() => setEditing(null)} />}
      {closing && <ClosePollDialog kind="channel" poll={closing} onClose={() => setClosing(null)} />}
    </>
  );
}
