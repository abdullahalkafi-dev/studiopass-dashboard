"use client";

import { useId, useState } from "react";
import { DialogCancel, DialogConfirm, Field, SelectInput, VaDialog } from "@/components/va/dialog";
import { useRole } from "@/contexts/role-context";
import { CustomerCareForm, PartnerAdminForm, StationPersonForm } from "./account-forms";
import type { CreateFormProps } from "./form-parts";
import { creatableRoles, ROLE_HINT, ROLE_LABEL, type StaffRole } from "./staff";
import { StationForm } from "./station-form";

export const createLabel = (role: StaffRole) =>
  role === "station_admin" ? "Create station and admin" : role === "partner_admin" ? "Create partner and admin" : "Create user";

/** The one create form of a role, used by the directory and by the role's own create page. */
export function CreateAccountForm({ role, ...props }: CreateFormProps & { role: StaffRole }) {
  switch (role) {
    case "partner_admin":
      return <PartnerAdminForm {...props} />;
    case "station_admin":
      return <StationForm {...props} onDone={props.onDone} />;
    case "customer_care":
      return <CustomerCareForm {...props} />;
    default:
      return <StationPersonForm {...props} kind={role} />;
  }
}

/** Account type first, then that role's own form. `only` fixes the type on a single-role page. */
export function CreateUserDialog({ start, only, onClose, onCreated }: { start?: StaffRole; only?: StaffRole; onClose: () => void; onCreated: () => void }) {
  const formId = useId();
  const allowed = creatableRoles(useRole());
  const [role, setRole] = useState<StaffRole>(only ?? (start && allowed.includes(start) ? start : allowed.includes("presenter") ? "presenter" : allowed[0]));
  const [busy, setBusy] = useState(false);

  return (
    <VaDialog
      title={only ? (only === "station_admin" ? "Create station and admin" : `Create ${ROLE_LABEL[only].toLowerCase()}`) : "Create user"}
      onClose={busy ? () => {} : onClose}
      footer={
        <>
          <DialogCancel onClick={onClose} disabled={busy} />
          <DialogConfirm type="submit" form={formId} loading={busy}>{createLabel(role)}</DialogConfirm>
        </>
      }
    >
      {!only && (
        <Field label="Account type" required hint={ROLE_HINT[role]}>
          <SelectInput value={role} disabled={busy} onChange={(e) => setRole(e.target.value as StaffRole)}>
            {allowed.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </SelectInput>
        </Field>
      )}
      <CreateAccountForm key={role} role={role} id={formId} onBusy={setBusy} onDone={onCreated} />
    </VaDialog>
  );
}
