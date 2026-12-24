"use client";

import { z } from "zod";
import type { ReactNode } from "react";
import { PasswordInput } from "@/components/shared/password-strength-input";
import { useGetCountriesQuery } from "@/features/country/countryApi";
import { useGetPartnersQuery } from "@/features/partner/partnerApi";
import { optionalPhoneSchema } from "@/lib/validators/phone";
import { passwordSchema } from "@/lib/validators/password";
import { idOf } from "./staff";

/** What every create form needs from the dialog or page around it. The submit button lives outside the form. */
export interface CreateFormProps {
  id: string;
  onBusy: (busy: boolean) => void;
  onDone: () => void;
}

export const usernameSchema = z
  .string()
  .min(3, "Username must be at least 3 characters")
  .regex(/^[a-zA-Z0-9_]+$/, "Letters, numbers and underscores only");

export const optionalEmailSchema = z.string().email("Enter a valid email address").optional().or(z.literal(""));

export const TWO = "grid items-start gap-x-3 gap-y-[15px] sm:grid-cols-2";

export function FormSection({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-[15px] rounded-lg border border-border p-3.5">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

interface CountryRow {
  id: string;
  name: string;
}
interface PartnerRow {
  id: string;
  name: string;
  country?: unknown;
}

export function useCountries() {
  const { data, isLoading } = useGetCountriesQuery();
  return { countries: (data?.data ?? []) as CountryRow[], loading: isLoading };
}

/** Partner organisations, limited to one country when given. Only the super admin may list them. */
export function usePartners(country?: string, skip = false) {
  const { data, isLoading } = useGetPartnersQuery({ limit: 100 }, { skip });
  const all = (data?.data ?? []) as PartnerRow[];
  return { partners: country ? all.filter((p) => idOf(p.country) === country) : all, loading: isLoading };
}

export interface ContactValue {
  fullName: string;
  email: string;
  phone: string;
}

/** First problem in the contact fields of an edit form, by field. */
export function contactErrors(v: ContactValue): Partial<Record<keyof ContactValue, string>> {
  const errors: Partial<Record<keyof ContactValue, string>> = {};
  if (!v.fullName.trim()) errors.fullName = "Enter a name";
  const email = optionalEmailSchema.safeParse(v.email.trim());
  if (!email.success) errors.email = email.error.issues[0]?.message;
  const phone = optionalPhoneSchema.safeParse(v.phone);
  if (!phone.success) errors.phone = phone.error.issues[0]?.message;
  return errors;
}

export interface NewPassword {
  on: boolean;
  value: string;
  again: string;
}
export const KEEP_PASSWORD: NewPassword = { on: false, value: "", again: "" };

export function newPasswordError(p: NewPassword): { value?: string; again?: string } | null {
  if (!p.on) return null;
  const parsed = passwordSchema.safeParse(p.value);
  if (!parsed.success) return { value: parsed.error.issues[0]?.message };
  return p.value === p.again ? null : { again: "The two passwords are not the same" };
}

/** "Reset password" switch that opens the new password fields. */
export function ResetPassword({ value, onChange, showErrors }: { value: NewPassword; onChange: (p: NewPassword) => void; showErrors: boolean }) {
  const error = showErrors ? newPasswordError(value) : null;
  return (
    <section className="space-y-[15px] rounded-lg border border-border p-3.5">
      <label className="flex min-h-[33px] w-fit items-center gap-2.5 text-[13px] font-medium">
        <input
          type="checkbox"
          className="h-[18px] w-[18px] accent-[var(--filter)]"
          checked={value.on}
          onChange={(e) => onChange({ on: e.target.checked, value: "", again: "" })}
        />
        Reset password
      </label>
      {value.on && (
        <>
          <div className={TWO}>
            <PasswordInput label="New password" required autoComplete="new-password" value={value.value} error={error?.value} onChange={(e) => onChange({ ...value, value: e.target.value })} />
            <PasswordInput label="Confirm password" required autoComplete="new-password" value={value.again} error={error?.again} onChange={(e) => onChange({ ...value, again: e.target.value })} />
          </div>
          <p className="text-xs text-muted-foreground">Use 8 or more characters with a capital letter, a small letter, a number and a symbol. Tell the person their new password yourself.</p>
        </>
      )}
    </section>
  );
}

