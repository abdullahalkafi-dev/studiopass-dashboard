"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { contactErrors, FormSection, KEEP_PASSWORD, newPasswordError, ResetPassword, TWO } from "@/components/users/form-parts";
import { ImageField, type PickedImage } from "@/components/users/image-field";
import { serverMessage } from "@/components/users/staff";
import { DialogCancel, DialogConfirm, Field, RequiredNote, TextArea, TextInput, VaDialog } from "@/components/va/dialog";
import { useUpdateStationMutation, useUploadStationCoverImageMutation, useUploadStationLogoMutation } from "@/features/station/stationApi";
import { useUpdateUserMutation } from "@/features/user/userApi";
import { resolveUrl } from "@/lib/utils";

export interface StationEdit {
  id: string;
  name: string;
  stationCode: string;
  category?: string;
  description?: string | null;
  website?: string | null;
  logo?: string | null;
  coverImage?: string | null;
  adminUser?: { id: string; fullName?: string | null; email?: string | null; phone?: string | null } | null;
}

/** Edits a station together with its admin's details. It never creates a station. */
export function EditStationModal({ station, onClose }: { station: StationEdit; onClose: () => void }) {
  const admin = station.adminUser;
  const noun = station.category === "channel" ? "Channel" : "Station";
  const [form, setForm] = useState({ name: station.name, description: station.description ?? "", website: station.website ?? "" });
  const [person, setPerson] = useState({ fullName: admin?.fullName ?? "", email: admin?.email ?? "", phone: admin?.phone ?? "" });
  const [password, setPassword] = useState(KEEP_PASSWORD);
  const [logo, setLogo] = useState<PickedImage | null>(null);
  const [cover, setCover] = useState<PickedImage | null>(null);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updateStation] = useUpdateStationMutation();
  const [uploadLogo] = useUploadStationLogoMutation();
  const [uploadCover] = useUploadStationCoverImageMutation();
  const [updateUser] = useUpdateUserMutation();

  const personErrors = checked && admin ? contactErrors(person) : {};
  const badWebsite = !!form.website.trim() && !URL.canParse(form.website.trim());
  const nameError = checked && !form.name.trim() ? "Enter a name" : undefined;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setChecked(true);
    if (!form.name.trim() || badWebsite || (admin && (Object.keys(contactErrors(person)).length || newPasswordError(password)))) return;
    setSaving(true);
    try {
      await updateStation({ id: station.id, name: form.name.trim(), description: form.description.trim(), website: form.website.trim() }).unwrap();
      if (logo) await uploadLogo({ id: station.id, file: logo.file }).unwrap();
      if (cover) await uploadCover({ id: station.id, file: cover.file }).unwrap();
      if (admin) {
        await updateUser({
          id: admin.id,
          fullName: person.fullName.trim(),
          email: person.email.trim(),
          phone: person.phone.trim(),
          ...(password.on ? { password: password.value } : {}),
        }).unwrap();
      }
      toast.success("Changes saved.");
      onClose();
    } catch (err) {
      toast.error(serverMessage(err, "Not every change was saved. Please check and try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <VaDialog
      title={admin ? `Edit ${noun.toLowerCase()} and admin` : `Edit ${noun.toLowerCase()}`}
      onClose={onClose}
      onSubmit={save}
      footer={
        <>
          <DialogCancel onClick={onClose} disabled={saving} />
          <DialogConfirm type="submit" loading={saving}>Save changes</DialogConfirm>
        </>
      }
    >
      <RequiredNote />
      <FormSection title={noun}>
        <div className={TWO}>
          <Field label={`${noun} name`} required error={nameError}>
            <TextInput value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-invalid={!!nameError} />
          </Field>
          <Field label={`${noun} code`} hint="The code cannot be changed">
            <TextInput value={station.stationCode} disabled />
          </Field>
          <Field label="Website" className="sm:col-span-2" error={checked && badWebsite ? "Enter a full address, for example https://example.com" : undefined}>
            <TextInput type="url" placeholder="https://example.com" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <TextArea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <ImageField kind="logo" label={`${noun} logo`} current={resolveUrl(station.logo)} value={logo} onChange={setLogo} />
          <ImageField kind="cover" label="Cover photo" current={resolveUrl(station.coverImage)} value={cover} onChange={setCover} />
        </div>
      </FormSection>
      {admin ? (
        <>
          <FormSection title={`${noun} admin`}>
            <div className={TWO}>
              <Field label="Full name" required error={personErrors.fullName} className="sm:col-span-2">
                <TextInput value={person.fullName} onChange={(e) => setPerson({ ...person, fullName: e.target.value })} aria-invalid={!!personErrors.fullName} />
              </Field>
              <Field label="Email" error={personErrors.email}>
                <TextInput type="email" value={person.email} onChange={(e) => setPerson({ ...person, email: e.target.value })} aria-invalid={!!personErrors.email} />
              </Field>
              <Field label="Phone" error={personErrors.phone}>
                <TextInput type="tel" value={person.phone} onChange={(e) => setPerson({ ...person, phone: e.target.value })} aria-invalid={!!personErrors.phone} />
              </Field>
            </div>
          </FormSection>
          <ResetPassword value={password} onChange={setPassword} showErrors={checked} />
        </>
      ) : (
        <p className="text-xs text-muted-foreground">This {noun.toLowerCase()} has no admin account.</p>
      )}
    </VaDialog>
  );
}
