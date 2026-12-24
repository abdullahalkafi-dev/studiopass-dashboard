"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog, ListFilterDialog, ListSummary, NO_LIST_FILTERS, PageMessage, StatusCell, activeFilters, apiMessage, useStationZone, type ListFilters } from "@/components/campaigns/shared";
import { POST_STATES, POST_TYPES, matchesPost, postState, postTypeLabel } from "@/components/campaigns/status-post";
import { TablePagination } from "@/components/shared/table-pagination";
import { PageTools } from "@/components/va/page-frame";
import { EmptyRow, IconAction, RowActions, TableWrap } from "@/components/va/pieces";
import { FilterButton, PrimaryAction, SearchBox } from "@/components/va/toolbar";
import { useRole } from "@/contexts/role-context";
import { useDeleteStatusMutation, useGetAllStationStatusesQuery, useGetEveryStationStatusQuery, type StatusMeta, type StatusPost } from "@/features/status/statusApi";
import { useDebounced } from "@/hooks/use-debounced";
import { useAppSelector } from "@/store/hooks";
import { count, tableDate } from "@/utils/table-format";

const PER_PAGE = 10;

export default function StatusPostsContent() {
  const role = useRole();
  const ownStation = useAppSelector((s) => s.auth.user)?.stationId || "";
  const isStationAdmin = role === "station_admin";
  const canManage = isStationAdmin || role === "super_admin" || role === "partner_admin";
  const zoneOf = useStationZone();

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<ListFilters>(NO_LIST_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [deleting, setDeleting] = useState<StatusPost | null>(null);
  const [page, setPage] = useState(1);
  const term = useDebounced(search.trim());

  const stationId: string = isStationAdmin ? ownStation : filters.station || "all";
  const noStation = isStationAdmin && !ownStation;
  // The server pages this list but can't search it, so a search or filter works on the full list instead
  const narrowed = !!(term || filters.status || filters.type);
  const paged = useGetAllStationStatusesQuery({ stationId, page, limit: PER_PAGE }, { skip: noStation || narrowed });
  const every = useGetEveryStationStatusQuery({ stationId }, { skip: noStation || !narrowed });
  const { data, isLoading, isError, isFetching } = narrowed ? every : paged;

  const matches = useMemo(
    () => (narrowed ? (every.data?.data ?? []).filter((p) => matchesPost(p, { search: term, status: filters.status, type: filters.type })) : []),
    [every.data, narrowed, term, filters.status, filters.type],
  );
  const meta: StatusMeta = data?.meta ?? {};
  const rows: StatusPost[] = narrowed ? matches.slice((page - 1) * PER_PAGE, page * PER_PAGE) : (paged.data?.data ?? []);
  const total = narrowed ? matches.length : (meta.total ?? 0);
  const pages = narrowed ? Math.ceil(total / PER_PAGE) : (meta.totalPage ?? 1);

  const [deleteStatus, { isLoading: isDeleting }] = useDeleteStatusMutation();
  const remove = async () => {
    if (!deleting) return;
    try {
      await deleteStatus(deleting._id).unwrap();
      toast.success("Status post deleted.");
      if (rows.length === 1 && page > 1) setPage(page - 1);
      setDeleting(null);
    } catch (err) {
      toast.error(apiMessage(err, "The post could not be deleted. Please try again."));
    }
  };

  if (noStation) return <PageMessage>Your account has no station yet, so there are no status posts to show.</PageMessage>;

  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
        <FilterButton onClick={() => setFiltering(true)} active={activeFilters(filters)} />
        {canManage && <PrimaryAction href="/campaigns/status-posts/create">Create Status Post</PrimaryAction>}
      </PageTools>

      <TableWrap stickyActions>
        <table className="min-w-[1060px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Content</th>
              <th>Type</th>
              <th>Views</th>
              <th>Likes</th>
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
                <td><StatusCell status={postState(p)} /></td>
                <td>{p.station?.name || "—"}</td>
                <td className="whitespace-nowrap" title={zoneOf(p.station)}>{tableDate(p.createdAt, zoneOf(p.station))}</td>
                <td className="whitespace-nowrap" title={zoneOf(p.station)}>{tableDate(p.expiresAt, zoneOf(p.station))}</td>
                <td>
                  <RowActions>
                    <IconAction kind="view" label="View post" href={`/campaigns/status-posts/${p._id}`} />
                    {canManage && <IconAction kind="delete" label="Delete post" onClick={() => setDeleting(p)} />}
                  </RowActions>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={10}>
                {isLoading ? "Loading status posts…" : isError ? "Status posts could not be loaded. Please try again." : narrowed || filters.station ? "No status posts match." : "No status posts yet."}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={pages} totalItems={total} itemLabel="posts" setPg={setPage} shown={rows.length} />
      <ListSummary
        items={[
          meta.activeCount !== undefined && `${count(meta.activeCount)} active`,
          meta.expiredCount !== undefined && `${count(meta.expiredCount)} expired`,
          meta.totalViews !== undefined && `${count(meta.totalViews)} views`,
          meta.totalLikes !== undefined && `${count(meta.totalLikes)} likes`,
        ]}
      />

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
      {deleting && (
        <ConfirmDialog title="Delete status post" confirm="Delete" loading={isDeleting} onConfirm={remove} onClose={() => setDeleting(null)}>
          <p className="line-clamp-3 font-medium">{deleting.content}</p>
          <p className="mt-2 text-muted-foreground">Listeners will no longer see this post. Its views and likes are removed too.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
