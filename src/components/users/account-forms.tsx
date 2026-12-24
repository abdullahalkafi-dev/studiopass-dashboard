"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { PasswordInput } from "@/components/shared/password-strength-input";
import { Field, RequiredNote, SelectInput, TextInput } from "@/components/va/dialog";
import { SearchSelect } from "@/components/va/pickers";
import { useRole } from "@/contexts/role-context";
import { useCreateMediaStationMutation } from "@/features/media-station/mediaStationApi";
import { useCreatePartnerMutation } from "@/features/partner/partnerApi";
import { useCreatePresenterMutation } from "@/features/presenter/presenterApi";
import { useGetStationsQuery } from "@/features/station/stationApi";
import { useCreateCustomerCareAgentMutation } from "@/features/user/userApi";
import { passwordSchema } from "@/lib/validators/password";
import { optionalPhoneSchema } from "@/lib/validators/phone";
import { useAppSelector } from "@/store/hooks";
import { FormSection, optionalEmailSchema, TWO, useCountries, usePartners, usernameSchema, type CreateFormProps } from "./form-parts";
import { CATEGORY_LABEL, idOf, serverMessage } from "./staff";

/* ── Partner admin ──────────────────────────────────────────────────────── */
const partnerSchema = z.object({
  partnerName: z.string().min(1, "Enter the partner name"),
  countryId: z.string().min(1, "Choose a country"),
  contactEmail: optionalEmailSchema,
  contactPhone: optionalPhoneSchema,
  adminFullName: z.string().min(1, "Enter the admin's full name"),
  adminUsername: usernameSchema,
  adminPassword: passwordSchema,
});

export function PartnerAdminForm({ id, onBusy, onDone }: CreateFormProps) {
  const { countries, loading } = useCountries();
  const [createPartner] = useCreatePartnerMutation();
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof partnerSchema>>({ resolver: zodResolver(partnerSchema), mode: "onTouched" });

  const save = handleSubmit(async (v) => {
    onBusy(true);
    try {
      await createPartner({ ...v, contactEmail: v.contactEmail || undefined, contactPhone: v.contactPhone || undefined }).unwrap();
      toast.success("Partner and admin created.");
      onDone();
    } catch (e) {
      toast.error(serverMessage(e, "The partner could not be created. Please try again."));
    } finally {
      onBusy(false);
    }
  });

  return (
    <form id={id} onSubmit={save} noValidate className="space-y-[15px]">
      <RequiredNote />
      <FormSection title="Partner">
        <div className={TWO}>
          <Field label="Partner name" required error={errors.partnerName?.message}>
            <TextInput placeholder="Capital FM Group" {...register("partnerName")} aria-invalid={!!errors.partnerName} />
          </Field>
          <Field label="Country" required error={errors.countryId?.message}>
            <SelectInput {...register("countryId")} disabled={loading} aria-invalid={!!errors.countryId}>
              <option value="">{loading ? "Loading…" : "Select country"}</option>
              {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </SelectInput>
          </Field>
          <Field label="Contact email" error={errors.contactEmail?.message}>
            <TextInput type="email" placeholder="office@example.com" {...register("contactEmail")} aria-invalid={!!errors.contactEmail} />
          </Field>
          <Field label="Contact phone" error={errors.contactPhone?.message}>
            <TextInput type="tel" placeholder="+256 700 000 000" {...register("contactPhone")} aria-invalid={!!errors.contactPhone} />
          </Field>
        </div>
      </FormSection>
      <FormSection title="Admin sign-in">
        <div className={TWO}>
          <Field label="Full name" required error={errors.adminFullName?.message}>
            <TextInput autoComplete="off" {...register("adminFullName")} aria-invalid={!!errors.adminFullName} />
          </Field>
          <Field label="Username" required error={errors.adminUsername?.message}>
            <TextInput autoComplete="off" autoCapitalize="none" {...register("adminUsername")} aria-invalid={!!errors.adminUsername} />
          </Field>
        </div>
        <PasswordInput label="Password" required autoComplete="new-password" showStrength error={errors.adminPassword?.message} {...register("adminPassword")} />
      </FormSection>
    </form>
  );
}

/* ── Presenter and media station: a person at an existing station ───────── */
const personSchema = z.object({
  fullName: z.string().min(1, "Enter a full name"),
  email: optionalEmailSchema,
  phone: optionalPhoneSchema,
  countryId: z.string().optional(),
  partnerId: z.string().optional(),
  stationId: z.string().min(1, "Choose a station"),
  username: usernameSchema,
  password: passwordSchema,
});

interface StationRow {
  _id?: string;
  id?: string;
  name: string;
  stationCode: string;
  category: string;
  country?: unknown;
  partner?: unknown;
}

/** Stations that may have presenter and media station accounts. Channels have neither. */
export function useStaffStations({ country, partner, skip }: { country?: string; partner?: string; skip?: boolean }) {
  const { data, isLoading } = useGetStationsQuery({ limit: 100 }, { skip });
  const options = ((data?.data ?? []) as StationRow[])
    .filter((s) => s.category !== "channel" && (!partner || idOf(s.partner) === partner) && (!country || idOf(s.country) === country))
    .map((s) => ({ value: idOf(s), label: s.name, hint: `${s.stationCode} · ${CATEGORY_LABEL[s.category] ?? s.category}` }));
  return { options, loading: isLoading };
}

export function StationPersonForm({ id, kind, onBusy, onDone }: CreateFormProps & { kind: "presenter" | "media_station" }) {
  const viewer = useRole();
  const ownStation = useAppSelector((s) => idOf(s.auth.user?.stationId));
  const isSuper = viewer === "super_admin";
  const atOwnStation = viewer === "station_admin";
  const [createPresenter] = useCreatePresenterMutation();
  const [createMediaStation] = useCreateMediaStationMutation();

  const { register, handleSubmit, setValue, control, formState: { errors } } = useForm<z.infer<typeof personSchema>>({
    resolver: zodResolver(personSchema),
    mode: "onTouched",
    defaultValues: { countryId: "", partnerId: "", stationId: atOwnStation ? ownStation : "" },
  });
  const [country, partner, station] = useWatch({ control, name: ["countryId", "partnerId", "stationId"] });
  const { countries } = useCountries();
  const { partners } = usePartners(country, !isSuper);
  const stations = useStaffStations({ country, partner, skip: atOwnStation });

  const save = handleSubmit(async (v) => {
    onBusy(true);
    try {
      const body = { fullName: v.fullName, stationId: v.stationId, username: v.username, password: v.password, email: v.email || undefined, phone: v.phone || undefined };
      await (kind === "presenter" ? createPresenter(body) : createMediaStation(body)).unwrap();
      toast.success(kind === "presenter" ? "Presenter created." : "Media station account created.");
      onDone();
    } catch (e) {
      toast.error(serverMessage(e, "The account could not be created. Please try again."));
    } finally {
      onBusy(false);
    }
  });

  return (
    <form id={id} onSubmit={save} noValidate className="space-y-[15px]">
      <RequiredNote />
      {isSuper && (
        <div className={TWO}>
          <Field label="Country" hint="Narrows the partner and station lists">
            <SelectInput {...register("countryId", { onChange: () => { setValue("partnerId", ""); setValue("stationId", ""); } })}>
              <option value="">All countries</option>
              {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </SelectInput>
          </Field>
          <Field label="Partner" hint="Narrows the station list">
            <SelectInput {...register("partnerId", { onChange: () => setValue("stationId", "") })}>
              <option value="">All partners</option>
              {partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </SelectInput>
          </Field>
        </div>
      )}
      <div className={TWO}>
        {!atOwnStation && (
          <Field label="Station" required htmlFor={`${id}-station`} error={errors.stationId?.message} className="sm:col-span-2">
            <SearchSelect
              id={`${id}-station`}
              value={station}
              onChange={(v) => setValue("stationId", v, { shouldValidate: true })}
              options={stations.options}
              loading={stations.loading}
              placeholder="Search by station name or code"
            />
          </Field>
        )}
        <Field label="Full name" required error={errors.fullName?.message}>
          <TextInput autoComplete="off" {...register("fullName")} aria-invalid={!!errors.fullName} />
        </Field>
        <Field label="Username" required error={errors.username?.message}>
          <TextInput autoComplete="off" autoCapitalize="none" {...register("username")} aria-invalid={!!errors.username} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <TextInput type="email" autoComplete="off" placeholder="name@example.com" {...register("email")} aria-invalid={!!errors.email} />
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          <TextInput type="tel" autoComplete="off" placeholder="+256 700 000 000" {...register("phone")} aria-invalid={!!errors.phone} />
        </Field>
      </div>
      <FormSection title="Set password">
        <PasswordInput label="Password" required autoComplete="new-password" showStrength error={errors.password?.message} {...register("password")} />
      </FormSection>
      {kind === "presenter" && <p className="text-xs text-muted-foreground">Assign the presenter to a show under Shows after saving.</p>}
    </form>
  );
}

/* ── Customer care ──────────────────────────────────────────────────────── */
const careSchema = z
  .object({
    fullName: z.string().min(1, "Enter a full name"),
    username: usernameSchema,
    email: optionalEmailSchema,
    phone: optionalPhoneSchema,
    password: passwordSchema,
    scopeType: z.enum(["global", "country"]),
    countryId: z.string().optional(),
  })
  .refine((v) => v.scopeType === "global" || !!v.countryId, { path: ["countryId"], message: "Choose a country" });

export function CustomerCareForm({ id, onBusy, onDone }: CreateFormProps) {
  const { countries, loading } = useCountries();
  const [createAgent] = useCreateCustomerCareAgentMutation();
  const { register, handleSubmit, control, formState: { errors } } = useForm<z.infer<typeof careSchema>>({
    resolver: zodResolver(careSchema),
    mode: "onTouched",
    defaultValues: { scopeType: "global", countryId: "" },
  });
  const scope = useWatch({ control, name: "scopeType" });

  const save = handleSubmit(async (v) => {
    onBusy(true);
    try {
      await createAgent({
        fullName: v.fullName,
        username: v.username,
        password: v.password,
        email: v.email || undefined,
        phone: v.phone || undefined,
        scopeType: v.scopeType,
        countryId: v.scopeType === "country" ? v.countryId : undefined,
      }).unwrap();
      toast.success("Customer care agent created.");
      onDone();
    } catch (e) {
      toast.error(serverMessage(e, "The agent could not be created. Please try again."));
    } finally {
      onBusy(false);
    }
  });

  return (
    <form id={id} onSubmit={save} noValidate className="space-y-[15px]">
      <RequiredNote />
      <div className={TWO}>
        <Field label="Full name" required error={errors.fullName?.message}>
          <TextInput autoComplete="off" {...register("fullName")} aria-invalid={!!errors.fullName} />
        </Field>
        <Field label="Username" required error={errors.username?.message}>
          <TextInput autoComplete="off" autoCapitalize="none" {...register("username")} aria-invalid={!!errors.username} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <TextInput type="email" autoComplete="off" placeholder="name@example.com" {...register("email")} aria-invalid={!!errors.email} />
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          <TextInput type="tel" autoComplete="off" placeholder="+256 700 000 000" {...register("phone")} aria-invalid={!!errors.phone} />
        </Field>
        <Field label="Works in" required>
          <SelectInput {...register("scopeType")}>
            <option value="global">All countries</option>
            <option value="country">One country</option>
          </SelectInput>
        </Field>
        {scope === "country" && (
          <Field label="Country" required error={errors.countryId?.message}>
            <SelectInput {...register("countryId")} disabled={loading} aria-invalid={!!errors.countryId}>
              <option value="">{loading ? "Loading…" : "Select country"}</option>
              {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </SelectInput>
          </Field>
        )}
      </div>
      <FormSection title="Set password">
        <PasswordInput label="Password" required autoComplete="new-password" showStrength error={errors.password?.message} {...register("password")} />
      </FormSection>
    </form>
  );
}
