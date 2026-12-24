"use client";

import { useState } from "react";
import { TablePagination } from "@/components/shared/table-pagination";
import { EmptyRow, TableWrap, ToneBadge } from "@/components/va/pieces";
import { useGetLogsQuery, type StationApiStats } from "@/features/station-api/stationApiKeyApi";
import { useTimezone } from "@/hooks/use-timezone";
import { count, tableDate } from "@/utils/table-format";

const PER_PAGE = 15;

export function RequestLog({ stationId, stats }: { stationId: string; stats?: StationApiStats }) {
  const timezone = useTimezone();
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, isFetching } = useGetLogsQuery({ stationId, page, limit: PER_PAGE });
  const rows = data?.logs ?? [];

  return (
    <>
      {stats && (
        <p className="mb-3 text-[13px] text-muted-foreground">
          {count(stats.hitsToday ?? 0)} requests today · {count(stats.totalHits ?? 0)} in total
          {stats.successRatio != null && ` · ${(stats.successRatio * 100).toFixed(1)}% successful`}
          {!!stats.avgResponseTimeMs && ` · ${stats.avgResponseTimeMs} ms average`}
        </p>
      )}
      <TableWrap>
        <table className="min-w-[920px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Created date</th>
              <th>Endpoint</th>
              <th>Query</th>
              <th>Status</th>
              <th>Response time</th>
              <th>Size</th>
              <th>IP address</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((log, i) => (
              <tr key={log.id}>
                <td>{(page - 1) * PER_PAGE + i + 1}</td>
                <td className="whitespace-nowrap">{tableDate(log.hitAt, timezone)}</td>
                <td className="whitespace-nowrap">{log.endpoint}</td>
                <td className="max-w-[220px] truncate" title={log.queryParams ? JSON.stringify(log.queryParams) : undefined}>{log.queryParams ? JSON.stringify(log.queryParams) : "—"}</td>
                <td><ToneBadge tone={log.statusCode >= 200 && log.statusCode < 300 ? "ok" : log.statusCode >= 400 ? "bad" : "wait"}>{log.statusCode}</ToneBadge></td>
                <td className="whitespace-nowrap">{log.responseTimeMs} ms</td>
                <td className="whitespace-nowrap">{log.responseSizeBytes ? `${(log.responseSizeBytes / 1024).toFixed(1)} KB` : "—"}</td>
                <td className="whitespace-nowrap">{log.ipAddress || "—"}</td>
              </tr>
            ))}
            {!rows.length && <EmptyRow colSpan={8}>{isLoading ? "Loading requests…" : isError ? "The requests could not be loaded. Please try again." : "No requests yet."}</EmptyRow>}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={data?.meta?.totalPage ?? 1} totalItems={data?.meta?.total ?? rows.length} itemLabel="requests" setPg={setPage} shown={rows.length} />
    </>
  );
}
