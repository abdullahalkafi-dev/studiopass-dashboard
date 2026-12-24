"use client";

import { useState } from "react";
import { HandCoins, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { DateText } from "@/components/campaigns/shared";
import { TablePagination } from "@/components/shared/table-pagination";
import { DetailRow, DialogCancel, DialogConfirm, Field, RequiredNote, SelectInput, TextInput, VaDialog } from "@/components/va/dialog";
import { PageTools } from "@/components/va/page-frame";
import { CountTabs, EmptyRow, IconAction, RowActions, TableWrap, ToneBadge, type Tone } from "@/components/va/pieces";
import { PeriodFields, SearchSelect } from "@/components/va/pickers";
import { DownloadButton, FilterButton, GhostAction, SearchBox } from "@/components/va/toolbar";
import { useRole } from "@/contexts/role-context";
import { useGetCountriesQuery } from "@/features/country/countryApi";
import {
  useGetDisbursementsQuery,
  useLazyGetDisbursementsQuery,
  useMarkDisbursementPaidMutation,
  useRetryDisbursementMutation,
  type DisbursementItem,
} from "@/features/disbursement/disbursementApi";
import { useGetPartnersQuery } from "@/features/partner/partnerApi";
import { useGetPrizeTypesQuery } from "@/features/prizeType/prizeTypeApi";
import { useGetStationsQuery } from "@/features/station/stationApi";
import { useDebounced } from "@/hooks/use-debounced";
import { useTimezone } from "@/hooks/use-timezone";
import { fetchAllRows } from "@/utils/fetch-all";
import { count, fromZonedInput, last30Days, money, saveFile, tableDate, toCsv } from "@/utils/table-format";

const PER_PAGE = 10;
const RETRYABLE_PRIZES = ["mobile_money", "airtime", "bonus_credits"];
const CASH_PRIZES = ["mobile_money", "airtime"];

type Tab = "successful" | "pending" | "processing" | "failed";
const STATUS: Record<DisbursementItem["status"], { label: string; tone: Tone }> = {
  successful: { label: "Successful", tone: "ok" },
  pending: { label: "Pending", tone: "wait" },
  processing: { label: "In progress", tone: "info" },
  failed: { label: "Failed", tone: "bad" },
  cancelled: { label: "Cancelled", tone: "off" },
};

interface Filters {
  start: string;
  end: string;
  country: string;
  partner: string;
  station: string;
  prizeType: string;
}
const NO_FILTERS: Filters = { start: "", end: "", country: "", partner: "", station: "", prizeType: "" };

type Named = { id?: string; _id?: string; name: string; code?: string };
const idOf = (n: Named) => n.id ?? n._id ?? "";

const errorText = (err: unknown, fallback: string) => (err as { data?: { message?: string } })?.data?.message || fallback;
const stationName = (d: DisbursementItem) => (typeof d.station === "object" && d.station?.name) || "—";
const challengeName = (d: DisbursementItem) => (typeof d.challenge === "object" && (d.challenge?.title || d.challenge?.name)) || "—";
/** Cash prizes are stored either as "UGX 5000" or as a bare number */
const prizeText = (d: DisbursementItem) =>
  CASH_PRIZES.includes(d.prizeTypeKey) && /^\d+(\.\d+)?$/.test(d.prizeValue ?? "") ? money(Number(d.prizeValue)) : d.prizeValue || "—";
const noteText = (d: DisbursementItem) =>
  d.provider === "manual"
    ? `Paid manually (ref ${d.providerReference})`
    : d.failureReason || (d.providerReference ? `Receipt ${d.providerReference}` : "—");
const canMarkPaid = (d: DisbursementItem) => d.prizeTypeKey === "mobile_money" && (d.status === "pending" || d.status === "failed");
const canRetry = (d: DisbursementItem) => d.status === "failed" && RETRYABLE_PRIZES.includes(d.prizeTypeKey);

function FilterDialog({ value, withPartner, timezone, onApply, onClose }: { value: Filters; withPartner: boolean; timezone: string; onApply: (f: Filters) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<Filters>(() => (value.start ? value : { ...value, ...last30Days(timezone) }));
  const { data: countriesData } = useGetCountriesQuery();
  const { data: partnersData } = useGetPartnersQuery({ limit: 100 }, { skip: !withPartner });
  const { data: stationsData, isFetching: loadingStations } = useGetStationsQuery({
    limit: 100,
    country: draft.country || undefined,
    partner: draft.partner || undefined,
  });
  const { data: prizeTypes } = useGetPrizeTypesQuery();
  const countries: Named[] = countriesData?.data ?? [];
  const partners: Named[] = partnersData?.data ?? [];
  const stations: Named[] = stationsData?.data ?? [];
  const badPeriod = !!draft.start && !!draft.end && draft.end < draft.start;
  const invalid = badPeriod || !draft.start || !draft.end;
  const active = Object.values(value).some(Boolean);

  return (
    <VaDialog
      title="Filter"
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault();
        if (!invalid) onApply(draft);
      }}
      footer={
        <>
          <DialogCancel onClick={active ? () => onApply(NO_FILTERS) : onClose}>{active ? "Clear filters" : "Cancel"}</DialogCancel>
          <DialogConfirm type="submit" disabled={invalid}>Filter</DialogConfirm>
        </>
      }
    >
      <RequiredNote />
      <PeriodFields start={draft.start} end={draft.end} onChange={(p) => setDraft((d) => ({ ...d, ...p }))} error={badPeriod ? "The end must be after the start." : undefined} />
      <div className="grid items-start gap-3 sm:grid-cols-2">
        {countries.length > 0 && (
          <Field label="Country">
            <SelectInput value={draft.country} onChange={(e) => setDraft((d) => ({ ...d, country: e.target.value, station: "" }))}>
              <option value="">All</option>
              {countries.map((c) => <option key={idOf(c)} value={idOf(c)}>{c.code ? `${c.name} (${c.code})` : c.name}</option>)}
            </SelectInput>
          </Field>
        )}
        {withPartner && (
          <Field label="Partner">
            <SelectInput value={draft.partner} onChange={(e) => setDraft((d) => ({ ...d, partner: e.target.value, station: "" }))}>
              <option value="">All</option>
              {partners.map((p) => <option key={idOf(p)} value={idOf(p)}>{p.name}</option>)}
            </SelectInput>
          </Field>
        )}
      </div>
      <Field label="Prize type">
        <SelectInput value={draft.prizeType} onChange={(e) => setDraft((d) => ({ ...d, prizeType: e.target.value }))}>
          <option value="">All</option>
          {(prizeTypes ?? []).map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
        </SelectInput>
      </Field>
      <Field label="Station" htmlFor="disbursement-station">
        <SearchSelect
          id="disbursement-station"
          value={draft.station}
          onChange={(station) => setDraft((d) => ({ ...d, station }))}
          options={stations.map((s) => ({ value: idOf(s), label: s.name }))}
          loading={loadingStations}
        />
      </Field>
    </VaDialog>
  );
}

function DetailDialog({ item, timezone, onClose }: { item: DisbursementItem; timezone: string; onClose: () => void }) {
  return (
    <VaDialog title="Disbursement details" onClose={onClose}>
      <div>
        <DetailRow label="Reference">{item.txRef || "—"}</DetailRow>
        <DetailRow label="Created date">{tableDate(item.createdAt, timezone)}</DetailRow>
        <DetailRow label="Winner">{item.winnerName}</DetailRow>
        <DetailRow label="Phone number">{item.phone || "—"}</DetailRow>
        <DetailRow label="Station">{stationName(item)}</DetailRow>
        <DetailRow label="Challenge">{challengeName(item)}</DetailRow>
        <DetailRow label="Prize type">{item.prizeLabel || "—"}</DetailRow>
        <DetailRow label="Prize">{prizeText(item)}</DetailRow>
        <DetailRow label="Status"><ToneBadge tone={STATUS[item.status].tone}>{STATUS[item.status].label}</ToneBadge></DetailRow>
        {item.failureReason && <DetailRow label="Reason">{item.failureReason}</DetailRow>}
        <DetailRow label="Payment reference">{item.providerReference || "—"}</DetailRow>
        {item.markedPaidAt && <DetailRow label="Marked as paid">{tableDate(item.markedPaidAt, timezone)}</DetailRow>}
        {item.manualNote && <DetailRow label="Note">{item.manualNote}</DetailRow>}
      </div>
    </VaDialog>
  );
}

/** Records a prize that accounts paid outside the system, for example to an MTN winner. */
function MarkPaidDialog({ item, onClose }: { item: DisbursementItem; onClose: () => void }) {
  const [markPaid, { isLoading }] = useMarkDisbursementPaidMutation();
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const ready = reference.trim().length >= 3;

  const save = async () => {
    if (!ready || isLoading) return;
    setError("");
    try {
      await markPaid({ id: item._id, reference: reference.trim(), note: note.trim() || undefined }).unwrap();
      toast.success("Prize recorded as paid.");
      onClose();
    } catch (err) {
      setError(errorText(err, "The payment could not be recorded. Please try again."));
    }
  };

  return (
    <VaDialog
      title="Mark prize as paid"
      onClose={() => !isLoading && onClose()}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      note="Use this only after the money was really sent to the winner, for example an MTN winner paid by accounts. The winner is notified, and this cannot be undone."
      footer={
        <>
          <DialogCancel onClick={onClose} disabled={isLoading} />
          <DialogConfirm type="submit" loading={isLoading} disabled={!ready}>Mark as paid</DialogConfirm>
        </>
      }
    >
      <RequiredNote />
      <div>
        <DetailRow label="Winner">{item.winnerName}</DetailRow>
        <DetailRow label="Phone number">{item.phone}</DetailRow>
        <DetailRow label="Prize">{prizeText(item)}</DetailRow>
      </div>
      <Field label="Payment reference" required hint="For example the MTN transaction ID. At least 3 characters.">
        <TextInput data-autofocus value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} />
      </Field>
      <Field label="Note" hint="For example: paid from the MTN business wallet.">
        <TextInput value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {error && <p role="alert" className="text-[13px] text-danger-ink">{error}</p>}
    </VaDialog>
  );
}

function RetryDialog({ item, onClose }: { item: DisbursementItem; onClose: () => void }) {
  const [retry, { isLoading }] = useRetryDisbursementMutation();
  const [error, setError] = useState("");
  const run = async () => {
    setError("");
    try {
      await retry(item._id).unwrap();
      toast.success("The payout was started again.");
      onClose();
    } catch (err) {
      setError(errorText(err, "The retry failed. Please try again."));
    }
  };
  return (
    <VaDialog
      title="Retry this payout?"
      size="sm"
      onClose={() => !isLoading && onClose()}
      footer={
        <>
          <DialogCancel onClick={onClose} disabled={isLoading} />
          <DialogConfirm onClick={run} loading={isLoading}>Retry payout</DialogConfirm>
        </>
      }
    >
      <p className="text-sm">{prizeText(item)} will be sent to {item.winnerName} ({item.phone}) again.</p>
      {item.failureReason && <p className="text-[13px] text-muted-foreground">Last attempt failed: {item.failureReason}</p>}
      {error && <p role="alert" className="text-[13px] text-danger-ink">{error}</p>}
    </VaDialog>
  );
}

export default function DisbursementsPage() {
  const timezone = useTimezone();
  const isSuperAdmin = useRole() === "super_admin";
  const [tab, setTab] = useState<Tab>("successful");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<{ kind: "view" | "paid" | "retry"; item: DisbursementItem } | null>(null);
  const term = useDebounced(search.trim());

  const scope = {
    search: term || undefined,
    country: filters.country || undefined,
    partner: filters.partner || undefined,
    station: filters.station || undefined,
    prizeType: filters.prizeType || undefined,
    from: fromZonedInput(filters.start, timezone),
    to: fromZonedInput(filters.end, timezone, true),
  };
  const { data, isLoading, isError, isFetching, refetch } = useGetDisbursementsQuery({ ...scope, status: tab, page, limit: PER_PAGE });
  const rows = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  // One row per status is enough to know how many there are
  const successful = useGetDisbursementsQuery({ ...scope, status: "successful", limit: 1 });
  const pending = useGetDisbursementsQuery({ ...scope, status: "pending", limit: 1 });
  const processing = useGetDisbursementsQuery({ ...scope, status: "processing", limit: 1 });
  const failed = useGetDisbursementsQuery({ ...scope, status: "failed", limit: 1 });
  const refresh = () => [{ refetch }, successful, pending, processing, failed].forEach((q) => void q.refetch());

  const [loadPage] = useLazyGetDisbursementsQuery();
  const [exporting, setExporting] = useState(false);
  const download = async () => {
    setExporting(true);
    try {
      const { rows: all, cut } = await fetchAllRows((p, limit) => loadPage({ ...scope, status: tab, page: p, limit }).unwrap());
      saveFile(
        toCsv([
          ["Created date", "Winner name", "Phone number", "Station", "Challenge", "Prize type", "Prize", "Reference", "Status", "Note"],
          ...all.map((d) => [tableDate(d.createdAt, timezone), d.winnerName, d.phone, stationName(d), challengeName(d), d.prizeLabel, prizeText(d), d.txRef, STATUS[d.status].label, noteText(d)]),
        ]),
        `disbursements-${tab}.csv`,
      );
      if (cut) toast.info(`Only the newest ${count(all.length)} records were downloaded. Use a shorter period for the rest.`);
      else toast.success("Disbursements downloaded.");
    } catch {
      toast.error("The download didn't work. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const active = [filters.start || filters.end, filters.country, filters.partner, filters.station, filters.prizeType].filter(Boolean).length;

  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search records" />
        <FilterButton onClick={() => setFiltering(true)} active={active} />
        <GhostAction onClick={refresh} disabled={isFetching} aria-label="Refresh" title="Refresh" className="w-10 px-0">
          <RefreshCw size={17} className={isFetching ? "animate-spin" : ""} />
        </GhostAction>
        <DownloadButton onClick={download} loading={exporting} disabled={!rows.length} label="Download disbursements" />
      </PageTools>

      <CountTabs<Tab>
        items={[
          { id: "successful", label: "Successful", count: successful.data?.meta.total, tone: "ok" },
          { id: "pending", label: "Pending", count: pending.data?.meta.total, tone: "info" },
          { id: "processing", label: "In progress", count: processing.data?.meta.total, tone: "info" },
          { id: "failed", label: "Failed", count: failed.data?.meta.total, tone: "bad" },
        ]}
        value={tab}
        onChange={(t) => { setTab(t); setPage(1); }}
      />

      <TableWrap stickyActions>
        <table className="min-w-[1080px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Created date</th>
              <th>Reference</th>
              <th>Winner</th>
              <th>Phone number</th>
              <th>Station</th>
              <th>Challenge</th>
              <th>Prize</th>
              <th>Status</th>
              <th>Note</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d, i) => (
              <tr key={d._id}>
                <td>{(page - 1) * PER_PAGE + i + 1}</td>
                <td><DateText>{tableDate(d.createdAt, timezone)}</DateText></td>
                <td className="whitespace-nowrap">{d.txRef || "—"}</td>
                <td>{d.winnerName}</td>
                <td className="whitespace-nowrap">{d.phone || "—"}</td>
                <td>{stationName(d)}</td>
                <td>{challengeName(d)}</td>
                <td className="whitespace-nowrap">{prizeText(d)}</td>
                <td><ToneBadge tone={STATUS[d.status].tone}>{STATUS[d.status].label}</ToneBadge></td>
                <td className="min-w-[160px]"><span className="line-clamp-2 max-w-[220px]" title={noteText(d)}>{noteText(d)}</span></td>
                <td>
                  <RowActions>
                    <IconAction kind="view" label="View details" onClick={() => setOpen({ kind: "view", item: d })} />
                    {canMarkPaid(d) && <IconAction icon={<HandCoins size={17} strokeWidth={1.8} />} label="Mark as paid" onClick={() => setOpen({ kind: "paid", item: d })} />}
                    {canRetry(d) && <IconAction icon={<RefreshCw size={17} strokeWidth={1.8} />} label="Retry payout" onClick={() => setOpen({ kind: "retry", item: d })} />}
                  </RowActions>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={11}>
                {isLoading ? "Loading disbursements…" : isError ? "The disbursements could not be loaded. Please try again." : `No ${tab === "processing" ? "prizes in progress" : `${tab} prizes`} found.`}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={data?.meta?.totalPage ?? 1} totalItems={total} itemLabel="disbursements" setPg={setPage} shown={rows.length} />

      {filtering && (
        <FilterDialog
          value={filters}
          withPartner={isSuperAdmin}
          timezone={timezone}
          onClose={() => setFiltering(false)}
          onApply={(f) => { setFilters(f); setPage(1); setFiltering(false); }}
        />
      )}
      {open?.kind === "view" && <DetailDialog item={open.item} timezone={timezone} onClose={() => setOpen(null)} />}
      {open?.kind === "paid" && <MarkPaidDialog item={open.item} onClose={() => setOpen(null)} />}
      {open?.kind === "retry" && <RetryDialog item={open.item} onClose={() => setOpen(null)} />}
    </>
  );
}
