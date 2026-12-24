"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DateText, ListFilterDialog, ListSummary, NO_LIST_FILTERS, Notice, StatusCell, activeFilters, idOf, sentence, useStationZone, type ListFilters, type StationRef } from "@/components/campaigns/shared";
import { CHALLENGE_STATES, CHALLENGE_TYPES, endOf, prizeText, startOf, typeLabel, type Challenge } from "@/components/challenges/challenge-info";
import { FeatureUnavailable } from "@/components/shared/feature-unavailable";
import { TablePagination } from "@/components/shared/table-pagination";
import { PageTools } from "@/components/va/page-frame";
import { EmptyRow, IconAction, RowActions, TableWrap } from "@/components/va/pieces";
import { DownloadButton, FilterButton, PrimaryAction, SearchBox } from "@/components/va/toolbar";
import { useRole } from "@/contexts/role-context";
import { useGetChallengeStatsQuery, useGetChallengesQuery, useLazyGetChallengesQuery } from "@/features/challenge/challengeApi";
import { useChannelType } from "@/hooks/use-channel-type";
import { useDebounced } from "@/hooks/use-debounced";
import { count, saveFile, tableDate, toCsv } from "@/utils/table-format";

const PER_PAGE = 10;
const EXPORT_PAGE = 100;
const EXPORT_PAGES = 50;

const channelName = (c: Challenge) => (typeof c.station === "object" ? (c.station as StationRef)?.name : undefined) || "—";

export default function ChallengesPage() {
  const role = useRole();
  const isTop = role === "super_admin" || role === "partner_admin";
  const { stationCategory, channelType } = useChannelType();
  // Channels made before types existed have none and still count
  const available = isTop || (stationCategory === "channel" && (!channelType || channelType === "challenges"));
  const zoneOf = useStationZone();

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<ListFilters>(NO_LIST_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [page, setPage] = useState(1);
  const term = useDebounced(search.trim());

  const scope = { search: term || undefined, status: filters.status || undefined, type: filters.type || undefined, station: filters.station || undefined };
  const { data, isLoading, isError, isFetching } = useGetChallengesQuery({ page, limit: PER_PAGE, ...scope }, { skip: !available });
  const { data: statsData } = useGetChallengeStatsQuery(undefined, { skip: !available });
  const [fetchChallenges] = useLazyGetChallengesQuery();
  const stats = statsData?.data;
  const rows: Challenge[] = data?.data || [];

  if (!available) {
    return <FeatureUnavailable title="Challenges are not available" message={'Challenges are only for channels whose type is "challenges".'} backHref="/" backLabel="Go to Dashboard" />;
  }

  const download = async () => {
    setExporting(true);
    try {
      const all: Challenge[] = [];
      for (let p = 1, pages = 1; p <= Math.min(pages, EXPORT_PAGES); p++) {
        const res = await fetchChallenges({ page: p, limit: EXPORT_PAGE, ...scope }).unwrap();
        all.push(...(res?.data ?? []));
        pages = res?.meta?.totalPage ?? 1;
      }
      const lines = all.map((c, i) => [i + 1, c.title, channelName(c), c.sponsorName, typeLabel(c.type), prizeText(c), c.totalParticipants ?? 0, tableDate(startOf(c), zoneOf(c.station)), tableDate(endOf(c), zoneOf(c.station)), zoneOf(c.station), sentence(c.status)]);
      saveFile(toCsv([["S/N", "Challenge", "Channel", "Sponsor", "Type", "Prize", "Participants", "Starts", "Ends", "Time zone", "Status"], ...lines]), "challenges.csv");
      toast.success("Challenges downloaded.");
    } catch {
      toast.error("The download didn't work. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
        <FilterButton onClick={() => setFiltering(true)} active={activeFilters(filters)} />
        <DownloadButton onClick={download} loading={exporting} disabled={!rows.length} label="Download challenges" />
        {isTop && <PrimaryAction href="/channels/challenges/create">Create Challenge</PrimaryAction>}
      </PageTools>

      {!isTop && <Notice>You can view challenges here. Only super admins and partner admins create or change them.</Notice>}

      <TableWrap stickyActions>
        <table className="min-w-[1060px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Challenge</th>
              <th>Channel</th>
              <th>Sponsor</th>
              <th>Type</th>
              <th>Prize</th>
              <th>Participants</th>
              <th>Starts</th>
              <th>Ends</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c, i) => {
              const id = idOf(c);
              const timezone = zoneOf(c.station);
              return (
                <tr key={id}>
                  <td>{(page - 1) * PER_PAGE + i + 1}</td>
                  <td className="min-w-[140px]">{c.title}</td>
                  <td>{channelName(c)}</td>
                  <td>{c.sponsorName || "—"}</td>
                  <td>{typeLabel(c.type)}</td>
                  <td className="min-w-[120px]">{prizeText(c)}</td>
                  <td>{count(c.totalParticipants ?? 0)}</td>
                  <td title={timezone}><DateText>{tableDate(startOf(c), timezone)}</DateText></td>
                  <td title={timezone}><DateText>{tableDate(endOf(c), timezone)}</DateText></td>
                  <td><StatusCell status={c.status || "draft"} /></td>
                  <td>
                    <RowActions>
                      <IconAction kind="view" label="View challenge" href={`/channels/challenges/${id}`} />
                      {isTop && <IconAction kind="edit" label="Edit challenge" href={`/channels/challenges/${id}/edit`} />}
                    </RowActions>
                  </td>
                </tr>
              );
            })}
            {!rows.length && (
              <EmptyRow colSpan={11}>
                {isLoading ? "Loading challenges…" : isError ? "Challenges could not be loaded. Please try again." : term || activeFilters(filters) ? "No challenges match." : "No challenges yet."}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={data?.meta?.totalPage ?? 1} totalItems={data?.meta?.total ?? 0} itemLabel="challenges" setPg={setPage} shown={rows.length} />
      {stats?.total > 0 && <ListSummary items={[`${count(stats.active ?? 0)} active`, `${count(stats.completed ?? 0)} completed`, `${count(stats.totalParticipants ?? 0)} participants`]} />}

      {filtering && (
        <ListFilterDialog
          value={filters}
          stationLabel={isTop ? "Channel" : undefined}
          category="channel"
          statuses={CHALLENGE_STATES}
          types={CHALLENGE_TYPES}
          onClose={() => setFiltering(false)}
          onApply={(f) => { setFilters(f); setPage(1); setFiltering(false); }}
        />
      )}
    </>
  );
}
