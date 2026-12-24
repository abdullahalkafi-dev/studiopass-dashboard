"use client";

import { useState } from "react";
import { toast } from "sonner";
import { TablePagination } from "@/components/shared/table-pagination";
import { DialogCancel, DialogConfirm, Field, RequiredNote, SelectInput, VaDialog } from "@/components/va/dialog";
import { PageTools } from "@/components/va/page-frame";
import { EmptyRow, TableWrap, ToneBadge, type Tone } from "@/components/va/pieces";
import { PeriodFields } from "@/components/va/pickers";
import { DownloadButton, FilterButton, SearchBox } from "@/components/va/toolbar";
import { useGetCountriesQuery } from "@/features/country/countryApi";
import { useGetTransactionsQuery, useLazyGetTransactionsQuery } from "@/features/credit/creditApi";
import { useGetPartnersQuery } from "@/features/partner/partnerApi";
import { useDebounced } from "@/hooks/use-debounced";
import { useTimezone } from "@/hooks/use-timezone";
import { fetchAllRows } from "@/utils/fetch-all";
import { count, fromZonedInput, last30Days, money, saveFile, tableDate, toCsv } from "@/utils/table-format";

interface CreditTransaction {
  _id: string;
  createdAt: string;
  user?: { fullName?: string; phone?: string } | null;
  country?: { name?: string } | null;
  paymentReference?: string;
  type: string;
  reason?: string;
  amount: number;
  localAmount?: number;
  currency?: string;
  status: "completed" | "pending" | "failed";
}

const TYPES: Record<string, string> = {
  purchase: "Purchase",
  admin_grant: "Credits added by staff",
  admin_deduction: "Credits removed by staff",
  message_deduction: "Message",
  call_deduction: "Call",
  call_refund: "Call refund",
  poll_deduction: "Poll vote",
  poll_refund: "Poll refund",
  challenge_deduction: "Challenge entry",
  challenge_refund: "Challenge refund",
  challenge_reward: "Challenge prize",
};
const STATUS: Record<CreditTransaction["status"], { label: string; tone: Tone }> = {
  completed: { label: "Successful", tone: "ok" },
  pending: { label: "Pending", tone: "wait" },
  failed: { label: "Failed", tone: "bad" },
};
const PER_PAGE = 10;

interface Filters {
  start: string;
  end: string;
  country: string;
  partner: string;
  type: string;
  status: string;
}
const NO_FILTERS: Filters = { start: "", end: "", country: "", partner: "", type: "", status: "" };

type Named = { id?: string; _id?: string; name: string };
const options = (list?: Named[]) => (list ?? []).map((n) => <option key={n.id ?? n._id} value={n.id ?? n._id}>{n.name}</option>);
const signed = (n: number) => `${n > 0 ? "+" : ""}${count(n)}`;
const listener = (t: CreditTransaction) => t.user?.fullName || t.user?.phone || "—";

function FilterDialog({ value, timezone, onApply, onClose }: { value: Filters; timezone: string; onApply: (f: Filters) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<Filters>(() => (value.start ? value : { ...value, ...last30Days(timezone) }));
  const { data: countries } = useGetCountriesQuery();
  const { data: partners } = useGetPartnersQuery({ limit: 100 });
  const badPeriod = !!draft.start && !!draft.end && draft.end < draft.start;
  const invalid = badPeriod || !draft.start || !draft.end;
  const active = Object.values(value).some(Boolean);
  const set = (patch: Partial<Filters>) => setDraft((d) => ({ ...d, ...patch }));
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
      <PeriodFields start={draft.start} end={draft.end} onChange={set} error={badPeriod ? "The end must be after the start." : undefined} />
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <Field label="Country">
          <SelectInput value={draft.country} onChange={(e) => set({ country: e.target.value })}>
            <option value="">All</option>
            {options(countries?.data)}
          </SelectInput>
        </Field>
        <Field label="Partner">
          <SelectInput value={draft.partner} onChange={(e) => set({ partner: e.target.value })}>
            <option value="">All</option>
            {options(partners?.data)}
          </SelectInput>
        </Field>
        <Field label="Type">
          <SelectInput value={draft.type} onChange={(e) => set({ type: e.target.value })}>
            <option value="">All</option>
            {Object.entries(TYPES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </SelectInput>
        </Field>
        <Field label="Status">
          <SelectInput value={draft.status} onChange={(e) => set({ status: e.target.value })}>
            <option value="">All</option>
            {Object.entries(STATUS).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
          </SelectInput>
        </Field>
      </div>
    </VaDialog>
  );
}

/** Every change of a listener's credits: purchases, credits given or removed by staff, and what was spent. */
export function CreditTransactionsPanel() {
  const timezone = useTimezone();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [page, setPage] = useState(1);
  const term = useDebounced(search.trim());

  const scope = {
    search: term || undefined,
    country: filters.country || undefined,
    partner: filters.partner || undefined,
    type: filters.type || undefined,
    status: filters.status || undefined,
    startDate: fromZonedInput(filters.start, timezone),
    endDate: fromZonedInput(filters.end, timezone, true),
  };
  const { data, isLoading, isError, isFetching } = useGetTransactionsQuery({ ...scope, page, limit: PER_PAGE });
  const rows: CreditTransaction[] = data?.data ?? [];

  const [loadPage] = useLazyGetTransactionsQuery();
  const [exporting, setExporting] = useState(false);
  const download = async () => {
    setExporting(true);
    try {
      const { rows: all, cut } = await fetchAllRows<CreditTransaction>((p, limit) => loadPage({ ...scope, page: p, limit }).unwrap());
      saveFile(
        toCsv([
          ["Created date", "Listener", "Country", "Reference", "Type", "Note", "Credits", "Amount", "Currency", "Status"],
          ...all.map((t) => [tableDate(t.createdAt, timezone), listener(t), t.country?.name, t.paymentReference, TYPES[t.type] ?? t.type, t.reason, t.amount, t.localAmount, t.currency, STATUS[t.status]?.label ?? t.status]),
        ]),
        "credit-transactions.csv",
      );
      if (cut) toast.info(`Only the newest ${count(all.length)} transactions were downloaded. Use a shorter period for the rest.`);
      else toast.success("Transactions downloaded.");
    } catch {
      toast.error("The download didn't work. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const active = [filters.start || filters.end, filters.country, filters.partner, filters.type, filters.status].filter(Boolean).length;

  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search records" />
        <FilterButton onClick={() => setFiltering(true)} active={active} />
        <DownloadButton onClick={download} loading={exporting} disabled={!rows.length} label="Download transactions" />
      </PageTools>
      <TableWrap>
        <table className="min-w-[980px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Created date</th>
              <th>Listener</th>
              <th>Country</th>
              <th>Reference</th>
              <th>Type</th>
              <th>Credits</th>
              <th>Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => (
              <tr key={t._id}>
                <td>{(page - 1) * PER_PAGE + i + 1}</td>
                <td className="whitespace-nowrap">{tableDate(t.createdAt, timezone)}</td>
                <td>{listener(t)}</td>
                <td>{t.country?.name || "—"}</td>
                <td className="whitespace-nowrap">{t.paymentReference || "—"}</td>
                <td>
                  {TYPES[t.type] ?? t.type}
                  {t.reason && <span className="block max-w-[260px] truncate text-xs text-muted-foreground" title={t.reason}>{t.reason}</span>}
                </td>
                <td>{signed(t.amount)}</td>
                <td className="whitespace-nowrap">{t.localAmount ? money(t.localAmount, t.currency) : "—"}</td>
                <td><ToneBadge tone={STATUS[t.status]?.tone ?? "off"}>{STATUS[t.status]?.label ?? t.status}</ToneBadge></td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={9}>{isLoading ? "Loading transactions…" : isError ? "The transactions could not be loaded. Please try again." : "No transactions found."}</EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={data?.meta?.totalPage ?? 1} totalItems={data?.meta?.total ?? 0} itemLabel="transactions" setPg={setPage} shown={rows.length} />
      {filtering && (
        <FilterDialog
          value={filters}
          timezone={timezone}
          onClose={() => setFiltering(false)}
          onApply={(f) => { setFilters(f); setPage(1); setFiltering(false); }}
        />
      )}
    </>
  );
}
