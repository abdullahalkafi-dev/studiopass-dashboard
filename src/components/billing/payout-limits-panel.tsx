"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DialogConfirm, Field, TextInput } from "@/components/va/dialog";
import { Panel } from "@/components/va/pieces";
import { useGetPayoutLimitsQuery, useUpdatePayoutLimitsMutation } from "@/features/payment/paymentApi";
import { money } from "@/utils/table-format";

const errorMessage = (err: unknown, fallback: string) =>
  (err as { data?: { message?: string } })?.data?.message || fallback;

export function PayoutLimitsPanel() {
  const { data, isLoading, isError, refetch } = useGetPayoutLimitsQuery();
  const [updateLimits, { isLoading: isSaving }] = useUpdatePayoutLimitsMutation();

  // What the user has typed; until they type, the saved values are shown
  const [draft, setDraft] = useState<{ max?: string; daily?: string }>({});

  const saved = data?.data;
  const maxPerWinner = draft.max ?? (saved ? String(saved.maxPerWinnerUgx) : "");
  const dailyLimit = draft.daily ?? (saved ? String(saved.dailyLimitUgx) : "");
  const setMaxPerWinner = (v: string) => setDraft((d) => ({ ...d, max: v }));
  const setDailyLimit = (v: string) => setDraft((d) => ({ ...d, daily: v }));

  const max = Number(maxPerWinner);
  const daily = Number(dailyLimit);
  const maxOk = maxPerWinner !== "" && Number.isInteger(max) && max >= 1 && max <= 10_000_000;
  const dailyOk = dailyLimit !== "" && Number.isInteger(daily) && daily >= 0;
  const dailyAboveMax = !dailyOk || !maxOk || daily === 0 || daily >= max;
  const changed = !!saved && (max !== saved.maxPerWinnerUgx || daily !== saved.dailyLimitUgx);
  const canSave = maxOk && dailyOk && dailyAboveMax && changed && !isSaving;

  const handleSave = async () => {
    try {
      await updateLimits({ maxPerWinnerUgx: max, dailyLimitUgx: daily }).unwrap();
      setDraft({});
      toast.success("Payout limits saved.");
    } catch (err) {
      toast.error(errorMessage(err, "The limits could not be saved. Please try again."));
    }
  };

  return (
    <Panel title="Prize payout limits" className="max-w-[720px]">
      <p className="-mt-2 mb-[18px] text-[13px] text-muted-foreground">
        Safety limits for challenge prizes that are paid automatically (Airtel Money and airtime). They protect the payout wallet from a mistaken or oversized prize. Changes apply straight away.
      </p>
      {isLoading ? (
        <p className="py-8 text-center text-[13px] text-muted-foreground">Loading limits…</p>
      ) : isError ? (
        <p className="py-8 text-center text-[13px] text-muted-foreground">
          The limits could not be loaded. <button type="button" onClick={() => refetch()} className="text-link underline">Try again</button>
        </p>
      ) : (
        <form
          className="space-y-[15px]"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSave) void handleSave();
          }}
        >
          <Field
            label="Maximum prize per winner (UGX)"
            required
            hint={`A challenge with a mobile money or airtime prize above this amount cannot be created, and is never paid.${maxOk ? ` Now ${money(max)}.` : ""}`}
            error={maxPerWinner !== "" && !maxOk ? "Whole number, UGX 1 to 10,000,000." : undefined}
          >
            <TextInput type="number" min={1} step={1} value={maxPerWinner} aria-invalid={maxPerWinner !== "" && !maxOk} onChange={(e) => setMaxPerWinner(e.target.value)} />
          </Field>
          <Field
            label="Maximum total paid out per day (UGX)"
            required
            hint="Mobile money and airtime prizes count together, per day in Uganda time. Enter 0 for no limit. When the limit is reached, the other prizes wait and are paid automatically the next day."
            error={
              dailyLimit !== "" && !dailyOk
                ? "Whole number, 0 or more."
                : !dailyAboveMax
                  ? "The daily limit cannot be lower than the maximum per winner, or a single prize could never be paid."
                  : undefined
            }
          >
            <TextInput type="number" min={0} step={1} value={dailyLimit} aria-invalid={!dailyAboveMax || (dailyLimit !== "" && !dailyOk)} onChange={(e) => setDailyLimit(e.target.value)} />
          </Field>
          <div className="flex justify-end">
            <DialogConfirm type="submit" loading={isSaving} disabled={!canSave}>Save limits</DialogConfirm>
          </div>
        </form>
      )}
    </Panel>
  );
}
