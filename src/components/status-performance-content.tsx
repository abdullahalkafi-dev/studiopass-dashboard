"use client";

import { useMemo, useState } from "react";
import { ListFilterDialog, ListSummary, NO_LIST_FILTERS, PageMessage, StatusCell, activeFilters, useStationZone, type ListFilters } from "@/components/campaigns/shared";
import { POST_STATES, POST_TYPES, matchesPost, postState, postTypeLabel } from "@/components/campaigns/status-post";
import { TablePagination } from "@/components/shared/table-pagination";
import { PageTools } from "@/components/va/page-frame";
import { EmptyRow, IconAction, TableWrap } from "@/components/va/pieces";
import { FilterButton, SearchBox } from "@/components/va/toolbar";
import { useRole } from "@/contexts/role-context";
import { useGetEveryStationStatusQuery } from "@/features/status/statusApi";
import { useAppSelector } from "@/store/hooks";
import { count, tableDate } from "@/utils/table-format";

const PER_PAGE = 10;

export default function StatusPerformanceContent() {
  const isStationAdmin = useRole() === "station_admin";
  const ownStation = useAppSelector((s) => s.auth.user)?.stationId || "";
  const noStation = isStationAdmin && !ownStation;
  const zoneOf = useStationZone();

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<ListFilters>(NO_LIST_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [page, setPage] = useState(1);

  const stationId: string = isStationAdmin ? ownStation : filters.station || "all";
  const { data, isLoading, isError, isFetching } = useGetEveryStationStatusQuery({ stationId }, { skip: noStation });

  const all = useMemo(() => data?.data ?? [], [data]);
  // Best performing first
  const ranked = useMemo(
    () => all.filter((p) => matchesPost(p, { search: search.trim(), status: filters.status, type: filters.type })).sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0)),
    [all, search, filters.status, filters.type],
  );
  const rows = ranked.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const views = data?.meta?.totalViews ?? all.reduce((sum, p) => sum + (p.viewCount ?? 0), 0);
  const withReports = all.some((p) => p.reportCount !== undefined);
  const columns = withReports ? 11 : 10;

  if (noStation) return <PageMessage>Your account has no station yet, so there is no performance to show.</PageMessage>;

  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
        <FilterButton onClick={() => setFiltering(true)} active={activeFilters(filters)} />
      </PageTools>

      <TableWrap stickyActions>
        <table className="min-w-[1060px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Content</th>
              <th>Type</th>
              <th aria-sort="descending">Views</th>
              <th>Likes</th>
              {withReports && <th>Reports</th>}
              <th>Status</th>
              <th>Station</th>
              <th>Created</th>
              <th>Expires</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p, i) => (
              <tr key={p._id}>
                <td>{(page - 1) * PER_PAGE + i + 1}</td>
                <td className="min-w-[200px]"><span className="line-clamp-2">{p.content}</span></td>
                <td>{postTypeLabel(p)}</td>
                <td>{count(p.viewCount ?? 0)}</td>
                <td>{count(p.likeCount ?? 0)}</td>
                {withReports && <td>{count(p.reportCount)}</td>}
                <td><StatusCell status={postState(p)} /></td>
                <td>{p.station?.name || "—"}</td>
                <td className="whitespace-nowrap" title={zoneOf(p.station)}>{tableDate(p.createdAt, zoneOf(p.station))}</td>
                <td className="whitespace-nowrap" title={zoneOf(p.station)}>{tableDate(p.expiresAt, zoneOf(p.station))}</td>
                <td><IconAction kind="view" label="View performance" href={`/campaigns/status-performance/${p._id}`} /></td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={columns}>
                {isLoading ? "Loading performance…" : isError ? "Performance could not be loaded. Please try again." : all.length ? "No status posts match." : "No status posts yet."}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={Math.ceil(ranked.length / PER_PAGE)} totalItems={ranked.length} itemLabel="posts" setPg={setPage} shown={rows.length} />
      {all.length > 0 && (
        <ListSummary items={["Most viewed first", `${count(views)} views in total`, `${count(Math.round(views / all.length))} views per post`, `${count(data?.meta?.activeCount ?? all.filter((p) => postState(p) === "active").length)} active`]} />
      )}

      {filtering && (
        <ListFilterDialog
          value={filters}
          stationLabel={isStationAdmin ? undefined : "Station"}
          statuses={POST_STATES}
          types={POST_TYPES}
          onClose={() => setFiltering(false)}
          onApply={(f) => { setFilters(f); setPage(1); setFiltering(false); }}
        />
      )}
    </>
  );
}
