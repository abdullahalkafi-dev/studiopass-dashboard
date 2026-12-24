"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { DialogCancel, DialogConfirm, Field, RequiredNote, TextInput, VaDialog } from "@/components/va/dialog";
import { PageTools } from "@/components/va/page-frame";
import { EmptyRow, IconAction, RowActions, StateBadge, TableWrap } from "@/components/va/pieces";
import { DownloadButton, PrimaryAction, SearchBox } from "@/components/va/toolbar";
import {
  useCreateCreditPackageMutation,
  useGetCreditPackagesQuery,
  useUpdateCreditPackageMutation,
  type CreditPackageAdmin,
} from "@/features/payment/paymentApi";
import { count, money, saveFile, toCsv } from "@/utils/table-format";

const errorText = (err: unknown, fallback: string) => (err as { data?: { message?: string } })?.data?.message || fallback;

/** Price of one credit in this package, e.g. 250 or 333.33 */
const perCredit = (p: { amountUgx: number; credits: number }) => (p.credits ? Math.round((p.amountUgx / p.credits) * 100) / 100 : 0);

function PackageDialog({ editing, onClose }: { editing: CreditPackageAdmin | null; onClose: () => void }) {
  const [createPackage, { isLoading: isCreating }] = useCreateCreditPackageMutation();
  const [updatePackage, { isLoading: isUpdating }] = useUpdateCreditPackageMutation();
  const [form, setForm] = useState({
    label: editing?.label ?? "",
    amountUgx: editing ? String(editing.amountUgx) : "",
    credits: editing ? String(editing.credits) : "",
    sortOrder: String(editing?.sortOrder ?? 0),
    isActive: editing?.isActive ?? true,
  });
  const [error, setError] = useState("");
  const saving = isCreating || isUpdating;

  const amount = Number(form.amountUgx);
  const credits = Number(form.credits);
  const sortOrder = Number(form.sortOrder || 0);
  const amountOk = Number.isInteger(amount) && amount >= 100 && amount <= 2_000_000;
  const creditsOk = Number.isInteger(credits) && credits >= 1 && credits <= 100_000;
  const orderOk = Number.isInteger(sortOrder) && Math.abs(sortOrder) <= 1000;
  const formOk = form.label.trim().length > 0 && amountOk && creditsOk && orderOk;

  const save = async () => {
    if (!formOk || saving) return;
    setError("");
    const payload = { label: form.label.trim(), amountUgx: amount, credits, sortOrder, isActive: form.isActive };
    try {
      if (editing) await updatePackage({ id: editing.id, patch: payload }).unwrap();
      else await createPackage(payload).unwrap();
      toast.success(editing ? "Package updated." : "Package created.");
      onClose();
    } catch (err) {
      setError(errorText(err, "The package could not be saved. Please try again."));
    }
  };

  return (
    <VaDialog
      title={editing ? "Edit package" : "Add package"}
      onClose={() => !saving && onClose()}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      note={
        editing
          ? "Changes apply to new purchases. Payments already made keep the price and credits they were bought at."
          : "An active package appears in the listener app straight away."
      }
      footer={
        <>
          <DialogCancel onClick={onClose} disabled={saving} />
          <DialogConfirm type="submit" loading={saving} disabled={!formOk}>{editing ? "Save changes" : "Create package"}</DialogConfirm>
        </>
      }
    >
      <RequiredNote />
      <Field label="Name" required>
        <TextInput data-autofocus value={form.label} maxLength={40} placeholder="For example: Starter" onChange={(e) => setForm({ ...form, label: e.target.value })} />
      </Field>
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <Field label="Price (UGX)" required error={form.amountUgx !== "" && !amountOk ? "Whole number, UGX 100 to 2,000,000." : undefined}>
          <TextInput type="number" min={100} step={1} value={form.amountUgx} aria-invalid={form.amountUgx !== "" && !amountOk} onChange={(e) => setForm({ ...form, amountUgx: e.target.value })} />
        </Field>
        <Field label="Credits" required error={form.credits !== "" && !creditsOk ? "Whole number, 1 to 100,000." : undefined}>
          <TextInput type="number" min={1} step={1} value={form.credits} aria-invalid={form.credits !== "" && !creditsOk} onChange={(e) => setForm({ ...form, credits: e.target.value })} />
        </Field>
      </div>
      {amountOk && creditsOk && (
        <p className="rounded-lg bg-tint px-3.5 py-2.5 text-[13px]">
          The listener pays {money(amount)} for {count(credits)} credit{credits === 1 ? "" : "s"}. That is <strong className="font-semibold">{money(perCredit({ amountUgx: amount, credits }))} per credit</strong>.
        </p>
      )}
      <Field label="Display order" hint="Lower numbers come first. With the same number, the cheaper one comes first." error={orderOk ? undefined : "Whole number, -1000 to 1000."}>
        <TextInput type="number" step={1} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
      </Field>
      <label className="flex min-h-[33px] w-fit cursor-pointer items-center gap-2.5 text-[13px] font-medium">
        <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="h-4 w-4 accent-[var(--primary)]" />
        Visible in the app
      </label>
      {error && <p role="alert" className="text-[13px] text-danger-ink">{error}</p>}
    </VaDialog>
  );
}

function HideDialog({ item, onClose }: { item: CreditPackageAdmin; onClose: () => void }) {
  const [updatePackage, { isLoading }] = useUpdateCreditPackageMutation();
  const run = async () => {
    try {
      await updatePackage({ id: item.id, patch: { isActive: false } }).unwrap();
      toast.success("Package hidden from the app.");
      onClose();
    } catch (err) {
      toast.error(errorText(err, "The package status could not be changed."));
    }
  };
  return (
    <VaDialog
      title="Hide this package?"
      size="sm"
      onClose={() => !isLoading && onClose()}
      footer={
        <>
          <DialogCancel onClick={onClose} disabled={isLoading} />
          <DialogConfirm tone="danger" onClick={run} loading={isLoading}>Hide package</DialogConfirm>
        </>
      }
    >
      <p className="text-sm">Listeners will no longer see {item.label} in the app. The payment history is kept, and you can show the package again at any time.</p>
    </VaDialog>
  );
}

export function CreditPackagesPanel() {
  const { data, isLoading, isError, refetch } = useGetCreditPackagesQuery();
  const [updatePackage] = useUpdateCreditPackageMutation();
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<{ editing: CreditPackageAdmin | null } | null>(null);
  const [hiding, setHiding] = useState<CreditPackageAdmin | null>(null);
  const [showingId, setShowingId] = useState<string | null>(null);

  const packages = data?.data ?? [];
  const term = search.trim().toLowerCase();
  const rows = term ? packages.filter((p) => `${p.label} ${p.amountUgx} ${p.credits}`.toLowerCase().includes(term)) : packages;
  const activeRates = Array.from(new Set(packages.filter((p) => p.isActive).map(perCredit)));

  const show = async (p: CreditPackageAdmin) => {
    setShowingId(p.id);
    try {
      await updatePackage({ id: p.id, patch: { isActive: true } }).unwrap();
      toast.success("Package is now visible in the app.");
    } catch (err) {
      toast.error(errorText(err, "The package status could not be changed."));
    } finally {
      setShowingId(null);
    }
  };

  const download = () =>
    saveFile(
      toCsv([["Package", "Price (UGX)", "Credits", "Per credit (UGX)", "Status"], ...rows.map((p) => [p.label, p.amountUgx, p.credits, perCredit(p), p.isActive ? "Active" : "Hidden"])]),
      "credit-packages.csv",
    );

  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={setSearch} placeholder="Search records" />
        <DownloadButton onClick={download} disabled={!rows.length} label="Download packages" />
        <PrimaryAction onClick={() => setForm({ editing: null })}>Add package</PrimaryAction>
      </PageTools>

      <p className="mb-4 max-w-[820px] text-[13px] text-muted-foreground">
        Listeners buy these packages with MTN or Airtel mobile money. The app always uses the price and credits set here. A hidden package keeps its payment history.
      </p>
      {activeRates.length > 1 && (
        <p className="mb-4 flex items-start gap-2 text-[13px]">
          <TriangleAlert size={16} className="mt-0.5 shrink-0 text-[#b86800] dark:text-[#ffc566]" aria-hidden="true" />
          Active packages have different prices per credit ({activeRates.map((r) => money(r)).join(", ")}). That is fine for discounts. Please check it is what you want.
        </p>
      )}

      <TableWrap stickyActions>
        <table className="min-w-[760px]">
          <thead>
            <tr>
              <th>S/N</th>
              <th>Package</th>
              <th>Price</th>
              <th>Credits</th>
              <th>Per credit</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p, i) => (
              <tr key={p.id}>
                <td>{i + 1}</td>
                <td>{p.label}</td>
                <td className="whitespace-nowrap">{money(p.amountUgx)}</td>
                <td>{count(p.credits)}</td>
                <td className="whitespace-nowrap">{money(perCredit(p))}</td>
                <td><StateBadge on={p.isActive}>{p.isActive ? "Active" : "Hidden"}</StateBadge></td>
                <td>
                  <RowActions>
                    <IconAction kind="edit" label={`Edit ${p.label}`} onClick={() => setForm({ editing: p })} />
                    {p.isActive ? (
                      <IconAction kind="disable" label={`Hide ${p.label} from the app`} onClick={() => setHiding(p)} />
                    ) : (
                      <IconAction kind="enable" label={`Show ${p.label} in the app`} onClick={() => void show(p)} disabled={showingId === p.id} />
                    )}
                  </RowActions>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={7}>
                {isLoading ? (
                  "Loading packages…"
                ) : isError ? (
                  <>The packages could not be loaded. <button type="button" onClick={() => refetch()} className="text-link underline">Try again</button></>
                ) : packages.length ? (
                  "No packages match this search."
                ) : (
                  "No packages yet. Listeners cannot buy credits until you add one."
                )}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>

      {form && <PackageDialog editing={form.editing} onClose={() => setForm(null)} />}
      {hiding && <HideDialog item={hiding} onClose={() => setHiding(null)} />}
    </>
  );
}
