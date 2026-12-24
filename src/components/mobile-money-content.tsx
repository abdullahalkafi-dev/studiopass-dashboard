"use client";

import { useState } from "react";
import { toast } from "sonner";
import { OperatorMark } from "@/components/billing/operator-mark";
import { TablePagination } from "@/components/shared/table-pagination";
import { DetailRow, DialogCancel, DialogConfirm, Field, RequiredNote, SelectInput, VaDialog } from "@/components/va/dialog";
import { PageTools } from "@/components/va/page-frame";
import { CountTabs, EmptyRow, TableWrap, ToneBadge, type TabItem, type Tone } from "@/components/va/pieces";
import { PeriodFields } from "@/components/va/pickers";
import { DownloadButton, FilterButton, SearchBox } from "@/components/va/toolbar";
import { useRole } from "@/contexts/role-context";
import { useGetCountriesQuery } from "@/features/country/countryApi";
import {
  useGetMobileMoneyPaymentsQuery,
  useLazyGetMobileMoneyPaymentsQuery,
  type MobileMoneyPayment,
  type PaymentGroup,
} from "@/features/payment/paymentApi";
import { useDebounced } from "@/hooks/use-debounced";
import { useTimezone } from "@/hooks/use-timezone";
import { fetchAllRows } from "@/utils/fetch-all";
import { count, fromZonedInput, last30Days, money, saveFile, tableDate, toCsv } from "@/utils/table-format";

type Tab = PaymentGroup | "conflicts";
const STATUS: Record<PaymentGroup, { label: string; tone: Tone }> = {
  successful: { label: "Successful", tone: "ok" },
  pending: { label: "Pending", tone: "wait" },
  failed: { label: "Failed", tone: "bad" },
};
const GATEWAY: Record<MobileMoneyPayment["provider"], string> = { payleo: "PayLeo", airtel: "Airtel Money API" };
const PER_PAGE = 10;

interface Filters {
  start: string;
  end: string;
  operator: string;
  country: string;
}
const NO_FILTERS: Filters = { start: "", end: "", operator: "", country: "" };

const operatorNote = (p: MobileMoneyPayment) =>
  p.operatorConflict ? "Check network" : p.operatorSource === "confirmed" ? "Confirmed" : "Unconfirmed";

function OperatorCell({ payment }: { payment: MobileMoneyPayment }) {
  return (
    <span className="flex items-center gap-2.5 whitespace-nowrap">
      {payment.operator && <OperatorMark operator={payment.operator} />}
      <span>
        <span className="block">{payment.operator ?? "Unknown"}</span>
        {payment.operatorSource !== "confirmed" && (
          <span className="block text-[11px] leading-4 text-muted-foreground" title="Worked out from the number. The provider has not confirmed the network.">
            Unconfirmed
          </span>
        )}
      </span>
      {payment.operatorConflict && <ToneBadge tone="bad">Check network</ToneBadge>}
    </span>
  );
}

function FilterDialog({ value, withCountry, timezone, onApply, onClose }: { value: Filters; withCountry: boolean; timezone: string; onApply: (f: Filters) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<Filters>(() => (value.start ? value : { ...value, ...last30Days(timezone) }));
  const { data: countriesData } = useGetCountriesQuery(undefined, { skip: !withCountry });
  const countries: { id?: string; _id?: string; name: string }[] = countriesData?.data ?? [];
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
      {withCountry && (
        <Field label="Country">
          <SelectInput value={draft.country} onChange={(e) => setDraft((d) => ({ ...d, country: e.target.value }))}>
            <option value="">All</option>
            {countries.map((c) => (
              <option key={c.id ?? c._id} value={c.id ?? c._id}>{c.name}</option>
            ))}
          </SelectInput>
        </Field>
      )}
      <Field label="Operator">
        <SelectInput value={draft.operator} onChange={(e) => setDraft((d) => ({ ...d, operator: e.target.value }))}>
          <option value="">All</option>
          <option value="mtn">MTN</option>
          <option value="airtel">Airtel</option>
          <option value="unknown">Unknown</option>
        </SelectInput>
      </Field>
    </VaDialog>
  );
}

function PaymentDialog({ payment: p, timezone, onClose }: { payment: MobileMoneyPayment; timezone: string; onClose: () => void }) {
  const otherLogin = p.loginPhone && p.loginPhone.replace(/\D/g, "") !== p.phoneNumber.replace(/\D/g, "");
  return (
    <VaDialog title="Payment details" onClose={onClose}>
      {p.operatorConflict && (
        <p className="rounded-lg border border-danger-ink/40 px-3.5 py-3 text-[13px]">
          The provider confirmed {p.confirmedOperator}, but the number starts like an {p.prefixOperator} number. Please check this payment.
        </p>
      )}
      <div>
        <DetailRow label="Transaction ID">{p.transactionId}</DetailRow>
        <DetailRow label="Status"><ToneBadge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</ToneBadge></DetailRow>
        {p.failureReason && <DetailRow label="Reason">{p.failureReason}</DetailRow>}
        <DetailRow label="Created date">{tableDate(p.createdAt, timezone)}</DetailRow>
        {p.completedAt && <DetailRow label="Completed date">{tableDate(p.completedAt, timezone)}</DetailRow>}
        <DetailRow label="Listener">{p.payerName || "—"}</DetailRow>
        <DetailRow label="MSISDN used to pay">{p.phoneNumber}</DetailRow>
        {otherLogin && <DetailRow label="Login number">{p.loginPhone}</DetailRow>}
        <DetailRow label="Operator">{p.operator ?? "Unknown"} ({operatorNote(p).toLowerCase()})</DetailRow>
        <DetailRow label="Network from the number">{p.prefixOperator ?? "Unknown"}</DetailRow>
        <DetailRow label="Network confirmed by the provider">{p.confirmedOperator ?? "Not confirmed"}</DetailRow>
        <DetailRow label="Amount">{money(p.amount, p.currency)}</DetailRow>
        <DetailRow label="Credits">{count(p.credits)}</DetailRow>
        <DetailRow label="Payment gateway">{GATEWAY[p.provider]}</DetailRow>
        <DetailRow label="Provider reference">{p.providerReference || "—"}</DetailRow>
        <DetailRow label="Country">{p.country || "—"}</DetailRow>
      </div>
    </VaDialog>
  );
}

export default function MobileMoneyContent() {
  const isSuperAdmin = useRole() === "super_admin";
  const timezone = useTimezone();

  const [tab, setTab] = useState<Tab>("successful");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [viewing, setViewing] = useState<MobileMoneyPayment | null>(null);
  const [page, setPage] = useState(1);
  const term = useDebounced(search.trim());

  const scope = {
    ...(tab === "conflicts" ? { conflict: true as const } : { status: tab }),
    operator: filters.operator || undefined,
    country: filters.country || undefined,
    search: term || undefined,
    startDate: fromZonedInput(filters.start, timezone),
    endDate: fromZonedInput(filters.end, timezone, true),
  };
  const { data, isLoading, isError, isFetching } = useGetMobileMoneyPaymentsQuery({ ...scope, page, limit: PER_PAGE });
  const rows = data?.data ?? [];
  const meta = data?.meta;
  const counts = meta?.counts;

  const [loadPage] = useLazyGetMobileMoneyPaymentsQuery();
  const [exporting, setExporting] = useState(false);
  const download = async () => {
    setExporting(true);
    try {
      const { rows: all, cut } = await fetchAllRows((p, limit) => loadPage({ ...scope, page: p, limit }).unwrap());
      saveFile(
        toCsv([
          ["Created date", "Transaction ID", "Listener", "MSISDN", "Operator", "Network check", "Network from the number", "Network confirmed by the provider", "Amount", "Currency", "Credits", "Status", "Reason", "Provider reference", "Country"],
          ...all.map((p) => [tableDate(p.createdAt, timezone), p.transactionId, p.payerName, p.phoneNumber, p.operator ?? "Unknown", operatorNote(p), p.prefixOperator, p.confirmedOperator, p.amount, p.currency, p.credits, STATUS[p.status].label, p.failureReason, p.providerReference, p.country]),
        ]),
        `mobile-money-${tab === "conflicts" ? "check-network" : tab}.csv`,
      );
      if (cut) toast.info(`Only the newest ${count(all.length)} payments were downloaded. Use a shorter period for the rest.`);
      else toast.success("Payments downloaded.");
    } catch {
      toast.error("The download didn't work. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const tabs: TabItem<Tab>[] = [
    { id: "successful", label: "Successful", count: counts?.successful, tone: "ok" },
    { id: "pending", label: "Pending", count: counts?.pending, tone: "info" },
    { id: "failed", label: "Failed", count: counts?.failed, tone: "bad" },
  ];
  if (counts?.conflicts || tab === "conflicts") tabs.push({ id: "conflicts", label: "Check network", count: counts?.conflicts, tone: "bad" });

  const active = [filters.start || filters.end, filters.operator, filters.country].filter(Boolean).length;
  const empty = !isSuperAdmin
    ? "Payments belong to listeners, not to a station, so there are none to show for a partner account."
    : tab === "conflicts"
      ? "No payments need a network check."
      : `No ${tab} payments found.`;

  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
        <FilterButton onClick={() => setFiltering(true)} active={active} />
        <DownloadButton onClick={download} loading={exporting} disabled={!rows.length} label="Download payments" />
      </PageTools>

      <div className="flex flex-wrap items-start justify-between gap-x-4">
        <CountTabs items={tabs} value={tab} onChange={(t) => { setTab(t); setPage(1); }} />
        {!!meta?.total && <p className="pb-3 text-[13px] text-muted-foreground sm:pt-2.5">{tab === "conflicts" ? "To check" : STATUS[tab].label}, total {money(meta.amount)}</p>}
      </div>

      <TableWrap>
        <table className="min-w-[980px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>Created date</th>
              <th>Transaction ID</th>
              <th>MSISDN</th>
              <th>Operator</th>
              <th>Amount · UGX</th>
              <th>Credits</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p, i) => (
              <tr key={p._id}>
                <td>{(page - 1) * PER_PAGE + i + 1}</td>
                <td className="whitespace-nowrap">{tableDate(p.createdAt, timezone)}</td>
                <td>
                  <button type="button" onClick={() => setViewing(p)} className="whitespace-nowrap rounded text-left text-link hover:underline" title="View details">
                    {p.transactionId}
                  </button>
                </td>
                <td className="whitespace-nowrap">{p.phoneNumber}</td>
                <td><OperatorCell payment={p} /></td>
                <td className="whitespace-nowrap">{p.currency === "UGX" ? count(p.amount) : money(p.amount, p.currency)}</td>
                <td>{count(p.credits)}</td>
                <td><ToneBadge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</ToneBadge></td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={8}>{isLoading ? "Loading payments…" : isError ? "The payments could not be loaded. Please try again." : empty}</EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={meta?.totalPage ?? 1} totalItems={meta?.total ?? 0} itemLabel="payments" setPg={setPage} shown={rows.length} />

      {filtering && (
        <FilterDialog
          value={filters}
          withCountry={isSuperAdmin}
          timezone={timezone}
          onClose={() => setFiltering(false)}
          onApply={(f) => { setFilters(f); setPage(1); setFiltering(false); }}
        />
      )}
      {viewing && <PaymentDialog payment={viewing} timezone={timezone} onClose={() => setViewing(null)} />}
    </>
  );
}
