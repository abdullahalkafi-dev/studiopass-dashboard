"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { TimePicker } from "@/components/shared/time-picker";
import { useStaffStations } from "@/components/users/account-forms";
import { TWO, useCountries, usePartners } from "@/components/users/form-parts";
import { idOf, serverMessage } from "@/components/users/staff";
import { DialogCancel, DialogConfirm, Field, RequiredNote, SelectInput, TextArea, TextInput, VaDialog } from "@/components/va/dialog";
import { SearchSelect } from "@/components/va/pickers";
import { DayPicker } from "@/components/va/pieces";
import { useRole } from "@/contexts/role-context";
import { useCreateShowMutation, useUpdateShowMutation, type ShowResponse } from "@/features/show/showApi";
import { useGetStaffQuery } from "@/features/user/userApi";
import { useAppSelector } from "@/store/hooks";

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Active presenters of one station, plus the one already on the show. */
function usePresenterOptions(station: string, current?: ShowResponse["presenter"]) {
  const { data, isFetching } = useGetStaffQuery({ role: "presenter", station, isActive: "true", limit: 100 }, { skip: !station });
  const options = (station ? (data?.data ?? []) : []).map((p) => ({ value: p.id, label: p.fullName || p.username || "Unnamed presenter", hint: p.username ?? undefined }));
  const currentId = idOf(current);
  if (currentId && !options.some((o) => o.value === currentId)) options.unshift({ value: currentId, label: current?.fullName || "Current presenter", hint: undefined });
  return { options, loading: isFetching };
}

/** One form for creating and editing a show. The submit button lives in the dialog or page around it. */
export function ShowForm({ id, show, onBusy, onDone }: { id: string; show?: ShowResponse; onBusy: (busy: boolean) => void; onDone: () => void }) {
  const viewer = useRole();
  const ownStation = useAppSelector((s) => idOf(s.auth.user?.stationId));
  const atOwnStation = viewer === "station_admin";
  const narrows = viewer === "super_admin" && !show;

  const [form, setForm] = useState({
    name: show?.name ?? "",
    station: show ? idOf(show.station) : atOwnStation ? ownStation : "",
    presenter: idOf(show?.presenter),
    days: show?.days ?? [],
    start: show?.startTime ?? "",
    end: show?.endTime ?? "",
    description: show?.description ?? "",
    active: show ? show.status !== "Inactive" : true,
  });
  const [country, setCountry] = useState("");
  const [partner, setPartner] = useState("");
  const [checked, setChecked] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const { countries } = useCountries();
  const { partners } = usePartners(country, !narrows);
  const stations = useStaffStations({ country, partner, skip: !!show || atOwnStation });
  const presenters = usePresenterOptions(form.station, show?.presenter);
  const [createShow] = useCreateShowMutation();
  const [updateShow] = useUpdateShowMutation();

  const problems = () => {
    const e: Partial<Record<"name" | "station" | "presenter" | "days" | "start" | "end", string>> = {};
    if (!form.name.trim()) e.name = "Enter a show name";
    if (!form.station) e.station = "Choose a station";
    if (!show && !form.presenter) e.presenter = "Choose a presenter";
    if (!form.days.length) e.days = "Choose at least one day";
    if (!form.start) e.start = "Choose a start time";
    if (!form.end) e.end = "Choose an end time";
    else if (form.start === form.end) e.end = "The end must be different from the start";
    else if (!show && form.start && minutes(form.end) < minutes(form.start)) e.end = "The end must be after the start";
    return e;
  };
  const errors = checked ? problems() : {};

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setChecked(true);
    if (Object.keys(problems()).length) return;
    onBusy(true);
    const body = { name: form.name.trim(), days: form.days, startTime: form.start, endTime: form.end };
    try {
      if (show) {
        await updateShow({ id: idOf(show), ...body, description: form.description.trim(), presenterId: form.presenter || null, status: form.active ? "Active" : "Inactive" }).unwrap();
      } else {
        await createShow({ ...body, stationId: form.station, presenterId: form.presenter, description: form.description.trim() || undefined }).unwrap();
      }
      toast.success(show ? "Changes saved." : "Show created.");
      onDone();
    } catch (err) {
      toast.error(serverMessage(err, "The show could not be saved. Please try again."));
    } finally {
      onBusy(false);
    }
  };

  return (
    <form id={id} onSubmit={save} noValidate className="space-y-[15px]">
      <RequiredNote />
      {narrows && (
        <div className={TWO}>
          <Field label="Country" hint="Narrows the partner and station lists">
            <SelectInput value={country} onChange={(e) => { setCountry(e.target.value); setPartner(""); set({ station: "", presenter: "" }); }}>
              <option value="">All countries</option>
              {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </SelectInput>
          </Field>
          <Field label="Partner" hint="Narrows the station list">
            <SelectInput value={partner} onChange={(e) => { setPartner(e.target.value); set({ station: "", presenter: "" }); }}>
              <option value="">All partners</option>
              {partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </SelectInput>
          </Field>
        </div>
      )}
      <div className={TWO}>
        {show ? (
          <Field label="Station" hint="A show stays at its station">
            <TextInput value={show.station?.name ?? ""} disabled />
          </Field>
        ) : !atOwnStation && (
          <Field label="Station" required htmlFor={`${id}-station`} error={errors.station}>
            <SearchSelect id={`${id}-station`} value={form.station} onChange={(station) => set({ station, presenter: "" })} options={stations.options} loading={stations.loading} placeholder="Search by station name or code" />
          </Field>
        )}
        <Field label="Show name" required error={errors.name}>
          <TextInput value={form.name} maxLength={100} placeholder="Morning Drive" onChange={(e) => set({ name: e.target.value })} aria-invalid={!!errors.name} />
        </Field>
        <Field
          label="Presenter"
          required={!show}
          htmlFor={`${id}-presenter`}
          error={errors.presenter}
          hint={!form.station ? "Choose a station first" : !presenters.loading && !presenters.options.length ? "This station has no active presenters. Create one under Users." : show ? "Leave empty for no presenter" : undefined}
          className={show || atOwnStation ? undefined : "sm:col-span-2"}
        >
          <SearchSelect id={`${id}-presenter`} value={form.presenter} onChange={(presenter) => set({ presenter })} options={presenters.options} loading={presenters.loading} disabled={!form.station} />
        </Field>
        {show && (
          <Field label="Status">
            <SelectInput value={form.active ? "on" : "off"} onChange={(e) => set({ active: e.target.value === "on" })}>
              <option value="on">Active</option>
              <option value="off">Disabled</option>
            </SelectInput>
          </Field>
        )}
      </div>
      <fieldset className="min-w-0">
        <legend className="mb-1 text-[13px] font-medium">Days of show <span className="font-bold text-[#bf233c] dark:text-[#ff94a8]" aria-hidden="true">*</span></legend>
        <DayPicker value={form.days} onChange={(days) => set({ days })} />
        {errors.days && <p role="alert" className="mt-1 text-xs text-danger-ink">{errors.days}</p>}
      </fieldset>
      <div className={TWO}>
        <TimePicker label="Show start time" value={form.start} onChange={(start) => set({ start })} error={errors.start} />
        <TimePicker label="Show end time" value={form.end} onChange={(end) => set({ end })} error={errors.end} />
      </div>
      <Field label="Description">
        <TextArea value={form.description} maxLength={500} placeholder="A short description of the show" onChange={(e) => set({ description: e.target.value })} />
      </Field>
    </form>
  );
}

export function EditShowDialog({ show, onClose }: { show: ShowResponse; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <VaDialog
      title="Edit show"
      onClose={onClose}
      footer={
        <>
          <DialogCancel onClick={onClose} disabled={busy} />
          <DialogConfirm type="submit" form="edit-show" loading={busy}>Save changes</DialogConfirm>
        </>
      }
    >
      <ShowForm id="edit-show" show={show} onBusy={setBusy} onDone={onClose} />
    </VaDialog>
  );
}

export function AssignPresenterDialog({ show, onClose }: { show: ShowResponse; onClose: () => void }) {
  const [presenter, setPresenter] = useState(idOf(show.presenter));
  const presenters = usePresenterOptions(idOf(show.station), show.presenter);
  const [updateShow, { isLoading }] = useUpdateShowMutation();
  const save = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await updateShow({ id: idOf(show), presenterId: presenter || null }).unwrap();
      toast.success(presenter ? "Presenter assigned." : "The show has no presenter now.");
      onClose();
    } catch (err) {
      toast.error(serverMessage(err, "The presenter could not be assigned. Please try again."));
    }
  };
  return (
    <VaDialog
      title="Assign presenter"
      size="sm"
      onClose={onClose}
      onSubmit={save}
      note={`${show.name} · ${show.station?.name ?? ""}`}
      footer={
        <>
          <DialogCancel onClick={onClose} disabled={isLoading} />
          <DialogConfirm type="submit" loading={isLoading}>Save</DialogConfirm>
        </>
      }
    >
      <Field label="Presenter" htmlFor="assign-presenter" hint="Leave empty for no presenter">
        <SearchSelect id="assign-presenter" value={presenter} onChange={setPresenter} options={presenters.options} loading={presenters.loading} />
      </Field>
      {/* Room for the list, which opens inside the dialog */}
      <div className="h-[150px]" aria-hidden="true" />
    </VaDialog>
  );
}
