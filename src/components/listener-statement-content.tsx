"use client";

import { useState } from "react";
import { toast } from "sonner";
import { TablePagination } from "@/components/shared/table-pagination";
import { PageHeading, PageTools } from "@/components/va/page-frame";
import { DownloadButton, FilterButton, SearchBox } from "@/components/va/toolbar";
import { DetailRow, DialogCancel, DialogConfirm, Field, RequiredNote, SelectInput, VaDialog } from "@/components/va/dialog";
import { EmptyRow, TableWrap, ToneBadge, type Tone } from "@/components/va/pieces";
import { PeriodFields, ShowPicker, StationPicker } from "@/components/va/pickers";
import { useRole } from "@/contexts/role-context";
import { getFieldVisibility } from "@/lib/access/permissions";
import { useGetStatementsQuery, useLazyExportStatementsQuery } from "@/features/statement/statementApi";
import { useAppSelector } from "@/store/hooks";
import { useDebounced } from "@/hooks/use-debounced";
import { useTimezone } from "@/hooks/use-timezone";
import { fromZonedInput, last30Days, money, saveFile, tableDate } from "@/utils/table-format";

export interface Statement {
  _id: string;
  createdAt: string;
  msisdn: string;
  amount: number;
  currency: string;
  operator?: string;
  ticket: string;
  showName?: string;
  mediaStation?: string;
  stationRef?: string;
  type: "Message" | "Call";
  status: string;
  creditsUsed: number;
  isFree?: boolean;
}

export const statementTone = (status: string): Tone => (/^succ/i.test(status) ? "ok" : /^pend/i.test(status) ? "wait" : "bad");

interface Filters {
  start: string;
  end: string;
  station: string;
  show: string;
  type: string;
}
const NO_FILTERS: Filters = { start: "", end: "", station: "", show: "", type: "" };
const PER_PAGE = 10;

function FilterDialog({ value, withStation, withType, timezone, onApply, onClose }: { value: Filters; withStation: boolean; withType: boolean; timezone: string; onApply: (f: Filters) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<Filters>(() => (value.start ? value : { ...value, ...last30Days(timezone) }));
  const badPeriod = !!draft.start && !!draft.end && draft.end < draft.start;
  const active = Object.values(value).some(Boolean);
  return (
    <VaDialog
      title="Filter"
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault();
        if (badPeriod || !draft.start || !draft.end) return;
        onApply(draft);
      }}
      footer={
        <>
          <DialogCancel onClick={active ? () => onApply(NO_FILTERS) : onClose}>{active ? "Clear filters" : "Cancel"}</DialogCancel>
          <DialogConfirm type="submit" disabled={badPeriod || !draft.start || !draft.end}>Filter</DialogConfirm>
        </>
      }
    >
      <RequiredNote />
      <PeriodFields start={draft.start} end={draft.end} onChange={(p) => setDraft((d) => ({ ...d, ...p }))} error={badPeriod ? "The end must be after the start." : undefined} />
      {withStation && (
        <Field label="Station" htmlFor="statement-station">
          <StationPicker id="statement-station" value={draft.station} onChange={(station) => setDraft((d) => ({ ...d, station, show: "" }))} />
        </Field>
      )}
      <Field label="Show" htmlFor="statement-show">
        <ShowPicker id="statement-show" value={draft.show} station={draft.station} onChange={(show) => setDraft((d) => ({ ...d, show }))} />
      </Field>
      {withType && (
        <Field label="Interaction type" required>
          <SelectInput value={draft.type} onChange={(e) => setDraft((d) => ({ ...d, type: e.target.value }))}>
            <option value="">All</option>
            <option value="Message">Message</option>
            <option value="Call">Call</option>
          </SelectInput>
        </Field>
      )}
    </VaDialog>
  );
}

export function StatementRows({ row, timezone, showStation, showRef }: { row: Statement; timezone: string; showStation: boolean; showRef: boolean }) {
  return (
    <div>
      <DetailRow label="Ticket">{row.ticket}</DetailRow>
      <DetailRow label="Created date">{tableDate(row.createdAt, timezone)}</DetailRow>
      <DetailRow label="MSISDN">{row.msisdn || "—"}</DetailRow>
      <DetailRow label="Operator">{row.operator || "—"}</DetailRow>
      <DetailRow label="Amount">{money(row.amount, row.currency)}</DetailRow>
      <DetailRow label="Credits used">{row.creditsUsed}{row.isFree ? " (free credit)" : ""}</DetailRow>
      <DetailRow label="Show">{row.showName || "—"}</DetailRow>
      {showStation && <DetailRow label="Station">{row.mediaStation || "—"}</DetailRow>}
      {showRef && <DetailRow label="Station reference">{row.stationRef || "—"}</DetailRow>}
      <DetailRow label="Type">{row.type}</DetailRow>
      <DetailRow label="Status"><ToneBadge tone={statementTone(row.status)}>{row.status}</ToneBadge></DetailRow>
    </div>
  );
}

export default function ListenerStatementContent() {
  const role = useRole();
  const timezone = useTimezone();
  const user = useAppSelector((s) => s.auth.user) as { channelType?: string; station?: { channelType?: string } } | null;
  const isPresenter = role === "presenter";
  const isPollChannel = user?.channelType === "polls" || user?.station?.channelType === "polls";
  const showStation = getFieldVisibility(role, "listener_statements", "mediaStation") === "visible";
  const showRef = getFieldVisibility(role, "listener_statements", "stationRef") === "visible";

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [viewing, setViewing] = useState<Statement | null>(null);
  const [page, setPage] = useState(1);
  const term = useDebounced(search.trim());

  const scope = {
    station: filters.station || undefined,
    show: filters.show || undefined,
    type: filters.type || undefined,
    search: term || undefined,
    startDate: fromZonedInput(filters.start, timezone),
    endDate: fromZonedInput(filters.end, timezone, true),
  };
  const { data, isLoading, isError, isFetching } = useGetStatementsQuery({ page, limit: PER_PAGE, ...scope });
  const rows: Statement[] = Array.isArray(data?.data) ? data.data : (data?.data?.statements ?? []);
  const total: number = data?.meta?.total ?? rows.length;
  const pages: number = data?.meta?.totalPage ?? 1;
  const columns = showStation ? 10 : 9;

  const [exportStatements, { isFetching: exporting }] = useLazyExportStatementsQuery();
  const download = async () => {
    try {
      const text = (await exportStatements(scope).unwrap()) as unknown as string;
      if (!text || text.trim().split("\n").length <= 1) {
        toast.info("There is nothing to download for this search.");
        return;
      }
      saveFile(text, `${isPollChannel ? "voter" : "listener"}-statement.csv`);
      toast.success("Statement downloaded.");
    } catch {
      toast.error("The download didn't work. Please try again.");
    }
  };

  const active = [filters.start || filters.end, filters.station, filters.show, filters.type].filter(Boolean).length;

  return (
    <>
      {isPollChannel && <PageHeading title="Voter Statement" crumbs={[{ label: "Home", href: "/" }, { label: "Voter Statement" }]} />}
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
        <FilterButton onClick={() => setFiltering(true)} active={active} />
        {!isPresenter && <DownloadButton onClick={download} loading={exporting} disabled={!rows.length} label="Download statement" />}
      </PageTools>

      <TableWrap>
        <table className="min-w-[900px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Created date</th>
              <th>MSISDN</th>
              <th>Amount</th>
              <th>Operator</th>
              <th>Ticket</th>
              <th>Show</th>
              {showStation && <th>Station</th>}
              <th>Type</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s, i) => (
              <tr key={s._id}>
                <td>{(page - 1) * PER_PAGE + i + 1}</td>
                <td className="whitespace-nowrap">{tableDate(s.createdAt, timezone)}</td>
                <td className="whitespace-nowrap">{s.msisdn || "—"}</td>
                <td className="whitespace-nowrap">{money(s.amount, s.currency)}</td>
                <td>{s.operator || "—"}</td>
                <td>
                  <button type="button" onClick={() => setViewing(s)} className="whitespace-nowrap rounded text-left text-link hover:underline" title="View details">
                    {s.ticket}
                  </button>
                </td>
                <td>{s.showName || "—"}</td>
                {showStation && <td>{s.mediaStation || "—"}</td>}
                <td>{s.type}</td>
                <td><ToneBadge tone={statementTone(s.status)}>{s.status}</ToneBadge></td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={columns}>{isLoading ? "Loading statements…" : isError ? "The statement could not be loaded. Please try again." : "No statements found."}</EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={pages} totalItems={total} itemLabel="statements" setPg={setPage} shown={rows.length} />

      {filtering && (
        <FilterDialog
          value={filters}
          withStation={showStation}
          withType={!isPollChannel}
          timezone={timezone}
          onClose={() => setFiltering(false)}
          onApply={(f) => { setFilters(f); setPage(1); setFiltering(false); }}
        />
      )}
      {viewing && (
        <VaDialog title="Statement details" onClose={() => setViewing(null)}>
          <StatementRows row={viewing} timezone={timezone} showStation={showStation} showRef={showRef} />
        </VaDialog>
      )}
    </>
  );
}
