"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { DialogCancel, DialogConfirm, Field, RequiredNote, TextInput, VaDialog } from "@/components/va/dialog";
import { SearchSelect } from "@/components/va/pickers";
import { useRole } from "@/contexts/role-context";
import { useUpdatePartnerMutation } from "@/features/partner/partnerApi";
import { useLazyGetStaffQuery, useUpdateUserMutation } from "@/features/user/userApi";
import { useStaffStations } from "./account-forms";
import { contactErrors, KEEP_PASSWORD, newPasswordError, ResetPassword, TWO } from "./form-parts";
import { ROLE_LABEL, serverMessage, type StaffMember } from "./staff";

/** Edits a presenter, media station or customer care account. */
export function EditUserDialog({ user, onClose }: { user: StaffMember; onClose: () => void }) {
  const viewer = useRole();
  const canMove = viewer !== "station_admin" && (user.role === "presenter" || user.role === "media_station");
  const [form, setForm] = useState({ fullName: user.fullName ?? "", email: user.email ?? "", phone: user.phone ?? "" });
  const [station, setStation] = useState(user.station?.id ?? "");
  const [password, setPassword] = useState(KEEP_PASSWORD);
  const [checked, setChecked] = useState(false);
  const [updateUser, { isLoading }] = useUpdateUserMutation();
  const stations = useStaffStations({ skip: !canMove });

  const errors = checked ? contactErrors(form) : {};
  const stationError = checked && canMove && !station ? "Choose a station" : undefined;
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setChecked(true);
    if (Object.keys(contactErrors(form)).length || newPasswordError(password) || (canMove && !station)) return;
    try {
      await updateUser({
        id: user.id,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        ...(canMove && station !== user.station?.id ? { stationId: station } : {}),
        ...(password.on ? { password: password.value } : {}),
      }).unwrap();
      toast.success("Changes saved.");
      onClose();
    } catch (err) {
      toast.error(serverMessage(err, "The changes could not be saved. Please try again."));
    }
  };

  return (
    <VaDialog
      title={`Edit ${ROLE_LABEL[user.role].toLowerCase()}`}
      onClose={onClose}
      onSubmit={save}
      footer={
        <>
          <DialogCancel onClick={onClose} disabled={isLoading} />
          <DialogConfirm type="submit" loading={isLoading}>Save changes</DialogConfirm>
        </>
      }
    >
      <RequiredNote />
      <div className={TWO}>
        <Field label="Full name" required error={errors.fullName}>
          <TextInput value={form.fullName} onChange={(e) => set({ fullName: e.target.value })} aria-invalid={!!errors.fullName} />
        </Field>
        <Field label="Username" hint="The username cannot be changed">
          <TextInput value={user.username ?? ""} disabled />
        </Field>
        <Field label="Email" error={errors.email}>
          <TextInput type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} aria-invalid={!!errors.email} />
        </Field>
        <Field label="Phone" error={errors.phone}>
          <TextInput type="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} aria-invalid={!!errors.phone} />
        </Field>
        {canMove && (
          <Field label="Station" required htmlFor="edit-user-station" error={stationError} className="sm:col-span-2">
            <SearchSelect id="edit-user-station" value={station} onChange={setStation} options={stations.options} loading={stations.loading} />
          </Field>
        )}
      </div>
      <ResetPassword value={password} onChange={setPassword} showErrors={checked} />
    </VaDialog>
  );
}

export interface PartnerEdit {
  id: string;
  name: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
}

/** Edits a partner organisation and, when asked, the password of its admin. */
export function EditPartnerDialog({ partner, onClose }: { partner: PartnerEdit; onClose: () => void }) {
  const [form, setForm] = useState({ fullName: partner.name, email: partner.contactEmail ?? "", phone: partner.contactPhone ?? "" });
  const [password, setPassword] = useState(KEEP_PASSWORD);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatePartner] = useUpdatePartnerMutation();
  const [updateUser] = useUpdateUserMutation();
  const [findStaff] = useLazyGetStaffQuery();

  // The server refuses an empty contact email, so an address that is there can be changed but not removed
  const problems = () => {
    const found = contactErrors(form);
    if (partner.contactEmail && !form.email.trim()) found.email = "The contact email can be changed but not removed";
    return found;
  };
  const errors = checked ? problems() : {};
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setChecked(true);
    if (Object.keys(problems()).length || newPasswordError(password)) return;
    setSaving(true);
    try {
      let adminId: string | undefined;
      if (password.on) {
        adminId = (await findStaff({ role: "partner_admin", partner: partner.id, limit: 1 }).unwrap()).data[0]?.id;
        if (!adminId) {
          toast.error("This partner has no admin account, so there is no password to reset.");
          return;
        }
      }
      await updatePartner({ id: partner.id, name: form.fullName.trim(), contactEmail: form.email.trim() || undefined, contactPhone: form.phone.trim() }).unwrap();
      if (adminId) await updateUser({ id: adminId, password: password.value }).unwrap();
      toast.success("Changes saved.");
      onClose();
    } catch (err) {
      toast.error(serverMessage(err, "The changes could not be saved. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <VaDialog
      title="Edit partner"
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
      <Field label="Partner name" required error={errors.fullName}>
        <TextInput value={form.fullName} onChange={(e) => set({ fullName: e.target.value })} aria-invalid={!!errors.fullName} />
      </Field>
      <div className={TWO}>
        <Field label="Contact email" error={errors.email}>
          <TextInput type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} aria-invalid={!!errors.email} />
        </Field>
        <Field label="Contact phone" error={errors.phone}>
          <TextInput type="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} aria-invalid={!!errors.phone} />
        </Field>
      </div>
      <ResetPassword value={password} onChange={setPassword} showErrors={checked} />
    </VaDialog>
  );
}
