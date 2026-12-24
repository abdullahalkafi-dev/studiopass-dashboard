"use client";

import { useState } from "react";
import { DialogCancel, DialogConfirm, Field, TextInput, VaDialog } from "@/components/va/dialog";
import { SearchSelect } from "@/components/va/pickers";
import { cn } from "@/lib/utils";
import { useGetCountriesQuery } from "@/features/country/countryApi";
import { useGetPartnersQuery } from "@/features/partner/partnerApi";
import { useGetStationsQuery } from "@/features/station/stationApi";

export interface DashboardFilters {
  country?: string;
  partnerId?: string;
  stationId?: string;
  startDate?: string;
  endDate?: string;
  dateRange?: string;
}

export const DATE_PRESETS = [
  { id: "today", label: "Today" },
  { id: "7days", label: "Last 7 days" },
  { id: "30days", label: "Last 30 days" },
  { id: "month", label: "This month" },
];

interface Named {
  id?: string;
  _id?: string;
  name: string;
  code?: string;
  stationCode?: string;
}
const options = (rows: Named[] | undefined) => (rows ?? []).map((r) => ({ value: (r.id ?? r._id) as string, label: r.name, hint: r.stationCode ?? r.code }));

/** Mounted only while open, so it always starts from the filters in use. */
export function DashboardFilterModal({ role, value, onApply, onClose }: { role: string; value: DashboardFilters; onApply: (f: DashboardFilters) => void; onClose: () => void }) {
  const isSuper = role === "super_admin";
  const [draft, setDraft] = useState<DashboardFilters>(value);
  const set = (patch: DashboardFilters) => setDraft((d) => ({ ...d, ...patch }));

  const countries = useGetCountriesQuery(undefined, { skip: !isSuper });
  const partners = useGetPartnersQuery(draft.country ? { country: draft.country } : {}, { skip: !isSuper });
  const stations = useGetStationsQuery({ partner: draft.partnerId, country: draft.country, limit: 100 });

  const badDates = !!draft.startDate && !!draft.endDate && draft.endDate < draft.startDate;
  const active = Object.values(value).some(Boolean);

  return (
    <VaDialog
      title="Filter"
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault();
        if (!badDates) onApply(Object.fromEntries(Object.entries(draft).filter(([, v]) => v)));
      }}
      footer={
        <>
          <span className="flex flex-wrap gap-2.5">
            <DialogCancel onClick={onClose} />
            {active && <DialogCancel onClick={() => onApply({})}>Clear filters</DialogCancel>}
          </span>
          <DialogConfirm type="submit" disabled={badDates}>Filter</DialogConfirm>
        </>
      }
    >
      {isSuper && (
        <div className="grid gap-[15px] sm:grid-cols-2">
          <Field label="Country" htmlFor="dash-country">
            <SearchSelect id="dash-country" placeholder="All countries" loading={countries.isFetching} options={options(countries.data?.data)} value={draft.country ?? ""} onChange={(country) => set({ country, partnerId: "", stationId: "" })} />
          </Field>
          <Field label="Partner" htmlFor="dash-partner">
            <SearchSelect id="dash-partner" placeholder="All partners" loading={partners.isFetching} options={options(partners.data?.data)} value={draft.partnerId ?? ""} onChange={(partnerId) => set({ partnerId, stationId: "" })} />
          </Field>
        </div>
      )}
      <Field label="Station" htmlFor="dash-station">
        <SearchSelect id="dash-station" placeholder="All stations" loading={stations.isFetching} options={options(stations.data?.data)} value={draft.stationId ?? ""} onChange={(stationId) => set({ stationId })} />
      </Field>
      <div role="group" aria-label="Period" className="grid gap-1.5">
        <span className="text-[13px] font-medium">Period</span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DATE_PRESETS.map((p) => {
            const on = draft.dateRange === p.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                onClick={() => set({ dateRange: on ? "" : p.id, startDate: "", endDate: "" })}
                className={cn("h-10 rounded-lg border px-2 text-[13px]", on ? "border-transparent bg-[var(--tab-active)] font-semibold text-white" : "border-border hover:bg-tint")}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid gap-[15px] sm:grid-cols-2">
        <Field label="From date">
          <TextInput type="date" value={draft.startDate ?? ""} max={draft.endDate || undefined} onChange={(e) => set({ startDate: e.target.value, dateRange: "" })} />
        </Field>
        <Field label="To date" error={badDates ? "The end date is before the start date." : undefined}>
          <TextInput type="date" value={draft.endDate ?? ""} min={draft.startDate || undefined} aria-invalid={badDates} onChange={(e) => set({ endDate: e.target.value, dateRange: "" })} />
        </Field>
      </div>
      <p className="text-xs text-muted-foreground">
        The period changes messages, calls, revenue and call operations. The hourly chart always shows today, and the cash flow and daily lists keep their own dates.
      </p>
    </VaDialog>
  );
}
