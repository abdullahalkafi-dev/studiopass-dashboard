"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { PasswordInput } from "@/components/shared/password-strength-input";
import { Field, RequiredNote, SelectInput, TextInput } from "@/components/va/dialog";
import { useRole } from "@/contexts/role-context";
import { useCreateStationMutation, useUploadStationCoverImageMutation, useUploadStationLogoMutation } from "@/features/station/stationApi";
import { passwordSchema } from "@/lib/validators/password";
import { FormSection, TWO, useCountries, usePartners, usernameSchema, type CreateFormProps } from "./form-parts";
import { ImageField, type PickedImage } from "./image-field";
import { CATEGORY_LABEL, CHANNEL_TYPES, serverMessage } from "./staff";

export type StationCategory = "radio" | "tv" | "channel";

const schemaFor = (needsPartner: boolean) =>
  z
    .object({
      name: z.string().min(1, "Enter a name"),
      category: z.enum(["radio", "tv", "channel"], { message: "Choose a type" }),
      channelType: z.string().optional(),
      countryId: z.string().optional(),
      partnerId: z.string().optional(),
      stationCode: z.string().min(3, "The code must be at least 3 characters").max(20, "The code can have up to 20 characters").regex(/^[a-zA-Z0-9-]+$/, "Letters, numbers and hyphens only"),
      adminFullName: z.string().min(1, "Enter the admin's full name"),
      adminUsername: usernameSchema,
      adminPassword: passwordSchema,
    })
    .superRefine((v, ctx) => {
      if (v.category === "channel" && !v.channelType) ctx.addIssue({ code: "custom", path: ["channelType"], message: "Choose a channel type" });
      if (needsPartner && !v.partnerId) ctx.addIssue({ code: "custom", path: ["partnerId"], message: "Choose a partner" });
    });
type Values = z.infer<ReturnType<typeof schemaFor>>;

/** Creates a station together with its first admin. `category` fixes the type on the Radio, TV and Channel pages. */
export function StationForm({ id, category, onBusy, onDone }: Omit<CreateFormProps, "onDone"> & { category?: StationCategory; onDone: (category: StationCategory) => void }) {
  const isPartner = useRole() === "partner_admin";
  const { countries, loading: loadingCountries } = useCountries();
  const [logo, setLogo] = useState<PickedImage | null>(null);
  const [cover, setCover] = useState<PickedImage | null>(null);
  const [createStation] = useCreateStationMutation();
  const [uploadLogo] = useUploadStationLogoMutation();
  const [uploadCover] = useUploadStationCoverImageMutation();

  const { register, handleSubmit, control, setValue, formState: { errors, isSubmitted } } = useForm<Values>({
    resolver: zodResolver(schemaFor(!isPartner)),
    mode: "onTouched",
    defaultValues: { category, channelType: "", countryId: "", partnerId: "" },
  });
  const [type, country] = useWatch({ control, name: ["category", "countryId"] });
  const { partners, loading: loadingPartners } = usePartners(country, isPartner);
  const noun = type === "channel" ? "Channel" : "Station";

  const save = handleSubmit(async (v) => {
    if (!logo) return;
    onBusy(true);
    try {
      const result = await createStation({
        name: v.name,
        stationCode: v.stationCode,
        category: v.category,
        ...(v.category === "channel" ? { channelType: v.channelType } : {}),
        ...(isPartner ? {} : { partnerId: v.partnerId, ...(v.countryId ? { countryId: v.countryId } : {}) }),
        adminFullName: v.adminFullName,
        adminUsername: v.adminUsername,
        adminPassword: v.adminPassword,
      }).unwrap();
      const stationId: string | undefined = result?.data?.station?.id;
      // The station already exists here: a failed picture must not look like a failed station
      if (stationId) {
        await uploadLogo({ id: stationId, file: logo.file }).unwrap().catch(() => toast.warning("The logo was not uploaded. Add it again with Edit."));
        if (cover) await uploadCover({ id: stationId, file: cover.file }).unwrap().catch(() => toast.warning("The cover photo was not uploaded. Add it again with Edit."));
      }
      toast.success(`${noun} and admin created.`);
      onDone(v.category);
    } catch (e) {
      toast.error(serverMessage(e, "The station could not be created. Please try again."));
    } finally {
      onBusy(false);
    }
  });

  return (
    <form id={id} onSubmit={save} noValidate className="space-y-[15px]">
      <RequiredNote />
      <FormSection title={noun}>
        <div className={TWO}>
          <Field label={`${noun} name`} required error={errors.name?.message}>
            <TextInput placeholder={type === "channel" ? "Capital Sports" : type === "tv" ? "Capital TV" : "Capital FM"} {...register("name")} aria-invalid={!!errors.name} />
          </Field>
          <Field label={`${noun} code`} required hint="Letters, numbers and hyphens" error={errors.stationCode?.message}>
            <TextInput placeholder="CAP-FM-UG" autoComplete="off" {...register("stationCode")} aria-invalid={!!errors.stationCode} />
          </Field>
          {!category && (
            <Field label="Station type" required error={errors.category?.message}>
              <SelectInput {...register("category")} defaultValue="" aria-invalid={!!errors.category}>
                <option value="" disabled>Select type</option>
                {Object.entries(CATEGORY_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </SelectInput>
            </Field>
          )}
          {type === "channel" && (
            <Field label="Channel type" required error={errors.channelType?.message}>
              <SelectInput {...register("channelType")} aria-invalid={!!errors.channelType}>
                <option value="">Select channel type</option>
                {CHANNEL_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </SelectInput>
            </Field>
          )}
          {!isPartner && (
            <>
              <Field label="Country">
                <SelectInput {...register("countryId", { onChange: () => setValue("partnerId", "") })} disabled={loadingCountries}>
                  <option value="">{loadingCountries ? "Loading…" : "Same as the partner"}</option>
                  {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </SelectInput>
              </Field>
              <Field label="Partner" required error={errors.partnerId?.message}>
                <SelectInput {...register("partnerId")} disabled={loadingPartners} aria-invalid={!!errors.partnerId}>
                  <option value="">{loadingPartners ? "Loading…" : "Select partner"}</option>
                  {partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </SelectInput>
              </Field>
            </>
          )}
          <ImageField kind="logo" label={`${noun} logo`} required value={logo} onChange={setLogo} error={isSubmitted && !logo ? "Choose a logo" : undefined} />
          <ImageField kind="cover" label="Cover photo" value={cover} onChange={setCover} />
        </div>
      </FormSection>
      <FormSection title={`${noun} admin`}>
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
