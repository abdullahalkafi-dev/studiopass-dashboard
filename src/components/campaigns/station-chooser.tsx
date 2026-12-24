"use client";

import { useState } from "react";
import { Field, SelectInput } from "@/components/va/dialog";
import { SearchSelect } from "@/components/va/pickers";
import { useRole } from "@/contexts/role-context";
import { useGetCountriesQuery } from "@/features/country/countryApi";
import { useGetPartnersQuery } from "@/features/partner/partnerApi";
import { useGetStationsQuery } from "@/features/station/stationApi";
import { useAppSelector } from "@/store/hooks";
import { idOf, type StationRef } from "./shared";

interface Named {
  _id?: string;
  id?: string;
  name: string;
  country?: string | { _id?: string; id?: string };
}

export function stationKind(s?: StationRef | null): string {
  if (s?.category === "channel" || s?.category === "channels") return s.channelType === "polls" ? "Poll channel" : "Channel";
  return s?.category === "tv" ? "TV" : "Radio";
}

/** Station field for super and partner admins. A super admin can narrow the list by country and partner first. */
export function StationChooser({ value, onChange, accept, error }: { value: string; onChange: (id: string) => void; accept: (s: StationRef) => boolean; error?: string }) {
  const role = useRole();
  const isSuper = role === "super_admin";
  const partnerId = useAppSelector((s) => s.auth.user)?.partnerId;
  const [country, setCountry] = useState("");
  const [partner, setPartner] = useState("");

  const { data: countryData, isLoading: countriesLoading } = useGetCountriesQuery(undefined, { skip: !isSuper });
  const { data: partnerData, isLoading: partnersLoading } = useGetPartnersQuery({ limit: 100 }, { skip: !isSuper });
  const { data: stationData, isLoading } = useGetStationsQuery({ limit: 100, ...(!isSuper && partnerId ? { partner: partnerId } : {}) });

  const countries: Named[] = countryData?.data || [];
  const partners = ((partnerData?.data || []) as Named[]).filter((p) => !country || idOf(p.country) === country);
  const stations = ((stationData?.data || []) as StationRef[])
    .filter(accept)
    .filter((s) => (partner ? idOf(s.partner) === partner : !country || idOf(s.country) === country));

  return (
    <div className="space-y-[15px]">
      {isSuper && (
        <div className="grid items-start gap-3 sm:grid-cols-2">
          <Field label="Country">
            <SelectInput value={country} disabled={countriesLoading} onChange={(e) => { setCountry(e.target.value); setPartner(""); onChange(""); }}>
              <option value="">{countriesLoading ? "Loading…" : "All countries"}</option>
              {countries.map((c) => <option key={idOf(c)} value={idOf(c)}>{c.name}</option>)}
            </SelectInput>
          </Field>
          <Field label="Partner">
            <SelectInput value={partner} disabled={partnersLoading} onChange={(e) => { setPartner(e.target.value); onChange(""); }}>
              <option value="">{partnersLoading ? "Loading…" : "All partners"}</option>
              {partners.map((p) => <option key={idOf(p)} value={idOf(p)}>{p.name}</option>)}
            </SelectInput>
          </Field>
        </div>
      )}
      <Field label="Station" required htmlFor="campaign-station" error={error}>
        <SearchSelect id="campaign-station" value={value} onChange={onChange} loading={isLoading} options={stations.map((s) => ({ value: idOf(s), label: s.name ?? "", hint: stationKind(s) }))} />
      </Field>
    </div>
  );
}
