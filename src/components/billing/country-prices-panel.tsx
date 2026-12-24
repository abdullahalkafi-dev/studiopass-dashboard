"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DialogConfirm, TextInput } from "@/components/va/dialog";
import { EmptyRow, TableWrap } from "@/components/va/pieces";
import { GhostAction } from "@/components/va/toolbar";
import { useGetCountriesQuery, useUpdateCountryMutation } from "@/features/country/countryApi";

interface Country {
  id?: string;
  _id?: string;
  name: string;
  code: string;
  currency?: string;
  messageCreditPrice?: number;
  callCreditPrice?: number;
}
type Draft = { message?: string; call?: string };

const validPrice = (v: string) => v.trim() !== "" && Number.isFinite(Number(v)) && Number(v) >= 0;

export function CountryPricesPanel() {
  const { data, isLoading, isError, refetch } = useGetCountriesQuery();
  const [updateCountry] = useUpdateCountryMutation();
  const [saving, setSaving] = useState(false);
  // Only what was typed; everything else shows the saved price
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  const rows = ((data?.data ?? []) as Country[]).map((c) => {
    const id = c.id ?? c._id ?? "";
    const saved = { message: String(c.messageCreditPrice ?? 1), call: String(c.callCreditPrice ?? 5) };
    const shown = { ...saved, ...drafts[id] };
    return { id, country: c, shown, changed: Number(shown.message) !== Number(saved.message) || Number(shown.call) !== Number(saved.call) || !validPrice(shown.message) || !validPrice(shown.call) };
  });
  const changed = rows.filter((r) => r.changed);
  const invalid = changed.some((r) => !validPrice(r.shown.message) || !validPrice(r.shown.call));

  const edit = (id: string, patch: Draft) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  const save = async () => {
    setSaving(true);
    const results = await Promise.allSettled(
      changed.map((r) => updateCountry({ id: r.id, messageCreditPrice: Number(r.shown.message), callCreditPrice: Number(r.shown.call) }).unwrap()),
    );
    const failed = changed.filter((_, i) => results[i].status === "rejected");
    setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([id]) => failed.some((r) => r.id === id))));
    if (failed.length) toast.error(`The prices could not be saved for ${failed.map((r) => r.country.name).join(", ")}. Please try again.`);
    else toast.success("Prices saved.");
    setSaving(false);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (changed.length && !invalid && !saving) void save();
      }}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[640px] text-[13px] text-muted-foreground">Price of one credit for a message and for a call, in the currency of each country.</p>
        <div className="flex items-center gap-2.5">
          <GhostAction onClick={() => setDrafts({})} disabled={!changed.length || saving}>Reset</GhostAction>
          <DialogConfirm type="submit" loading={saving} disabled={!changed.length || invalid}>Save prices</DialogConfirm>
        </div>
      </div>
      <TableWrap>
        <table className="min-w-[680px]">
          <thead>
            <tr>
              <th>S/N</th>
              <th>Country</th>
              <th>Code</th>
              <th>Currency</th>
              <th>Message price</th>
              <th>Call price</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id}>
                <td>{i + 1}</td>
                <td>{r.country.name}</td>
                <td>{r.country.code}</td>
                <td>{r.country.currency || "UGX"}</td>
                {(["message", "call"] as const).map((field) => (
                  <td key={field}>
                    <TextInput
                      type="number"
                      min={0}
                      step="0.01"
                      value={r.shown[field]}
                      aria-label={`${field === "message" ? "Message" : "Call"} price for ${r.country.name}`}
                      aria-invalid={!validPrice(r.shown[field])}
                      onChange={(e) => edit(r.id, { [field]: e.target.value })}
                      className="h-[37px] max-w-[150px]"
                    />
                  </td>
                ))}
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={6}>
                {isLoading ? (
                  "Loading prices…"
                ) : isError ? (
                  <>The prices could not be loaded. <button type="button" onClick={() => refetch()} className="text-link underline">Try again</button></>
                ) : (
                  "No countries yet."
                )}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      {invalid && <p role="alert" className="mt-3 text-[13px] text-danger-ink">Prices must be numbers, 0 or more.</p>}
    </form>
  );
}
