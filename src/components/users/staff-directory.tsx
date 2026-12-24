"use client";

import { useState } from "react";
import { MonitorSmartphone, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { EditStationModal } from "@/components/modals/edit-station-modal";
import { ManageStudioDevicesModal } from "@/components/modals/manage-studio-devices-modal";
import { Reset2FAModal } from "@/components/modals/reset-2fa-modal";
import { ViewStationDetailsModal } from "@/components/modals/view-station-details-modal";
import { ViewUserDetailsModal } from "@/components/modals/view-user-details-modal";
import { Avatar } from "@/components/shared/section-header";
import { TablePagination } from "@/components/shared/table-pagination";
import { DialogCancel, DialogConfirm, Field, SelectInput, VaDialog } from "@/components/va/dialog";
import { PageTools } from "@/components/va/page-frame";
import { SearchSelect, StationPicker } from "@/components/va/pickers";
import { CountTabs, EmptyRow, IconAction, RowActions, StateBadge, TableWrap } from "@/components/va/pieces";
import { DownloadButton, FilterButton, PrimaryAction, SearchBox } from "@/components/va/toolbar";
import { useRole } from "@/contexts/role-context";
import { useDeactivatePartnerMutation, useGetPartnersQuery, useLazyGetPartnersQuery, useReactivatePartnerMutation } from "@/features/partner/partnerApi";
import { useDeactivateUserMutation, useGetStaffQuery, useLazyGetStaffQuery, useReactivateUserMutation, type StaffParams } from "@/features/user/userApi";
import { useDebounced } from "@/hooks/use-debounced";
import { useTimezone } from "@/hooks/use-timezone";
import { allPages } from "@/utils/fetch-all";
import { saveFile, tableDay, toCsv } from "@/utils/table-format";
import { ConfirmDialog } from "./confirm-dialog";
import { CreateUserDialog } from "./create-user-dialog";
import { EditPartnerDialog, EditUserDialog } from "./edit-user-dialog";
import { useCountries, usePartners } from "./form-parts";
import { creatableRoles, initialsOf, ROLE_LABEL, visibleRoles, type StaffMember, type StaffRole } from "./staff";

const PER_PAGE = 10;

interface Filters {
  role: string;
  isActive: string;
  station: string;
  country: string;
  partner: string;
}
const NO_FILTERS: Filters = { role: "", isActive: "", station: "", country: "", partner: "" };

function FilterDialog({ value, only, onApply, onClose }: { value: Filters; only?: StaffRole; onApply: (f: Filters) => void; onClose: () => void }) {
  const viewer = useRole();
  const isSuper = viewer === "super_admin";
  const [draft, setDraft] = useState(value);
  const { countries } = useCountries();
  const { partners, loading } = usePartners(draft.country, !isSuper);
  const active = Object.values(value).some(Boolean);
  const set = (patch: Partial<Filters>) => setDraft((d) => ({ ...d, ...patch }));
  const hasStation = viewer !== "station_admin" && only !== "partner_admin" && only !== "customer_care";
  const hasPartner = isSuper && only !== "partner_admin" && only !== "customer_care";

  return (
    <VaDialog
      title="Filter"
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault();
        onApply(draft);
      }}
      footer={
        <>
          <DialogCancel onClick={active ? () => onApply(NO_FILTERS) : onClose}>{active ? "Clear filters" : "Cancel"}</DialogCancel>
          <DialogConfirm type="submit">Filter</DialogConfirm>
        </>
      }
    >
      {!only && (
        <div className="grid gap-x-3 gap-y-[15px] sm:grid-cols-2">
          <Field label="Account type">
            <SelectInput value={draft.role} onChange={(e) => set({ role: e.target.value })}>
              <option value="">All account types</option>
              {visibleRoles(viewer).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </SelectInput>
          </Field>
          <Field label="Status">
            <SelectInput value={draft.isActive} onChange={(e) => set({ isActive: e.target.value })}>
              <option value="">All</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </SelectInput>
          </Field>
        </div>
      )}
      {hasStation && (
        <Field label="Station" htmlFor="staff-station">
          <StationPicker id="staff-station" value={draft.station} onChange={(station) => set({ station })} />
        </Field>
      )}
      {isSuper && (
        <Field label="Country">
          <SelectInput value={draft.country} onChange={(e) => set({ country: e.target.value, partner: "" })}>
            <option value="">All countries</option>
            {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </SelectInput>
        </Field>
      )}
      {hasPartner && (
        <Field label="Partner" htmlFor="staff-partner">
          <SearchSelect id="staff-partner" value={draft.partner} onChange={(partner) => set({ partner })} options={partners.map((p) => ({ value: p.id, label: p.name }))} loading={loading} />
        </Field>
      )}
    </VaDialog>
  );
}

interface PartnerRow {
  id: string;
  name: string;
  logo?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  country?: { _id?: string; id?: string; name?: string } | null;
  status: string;
  createdAt: string;
}

/** The Partner Admins page lists the organisations, so a partner without an admin is still there. */
const partnerAsRow = (p: PartnerRow): StaffMember => ({
  id: p.id,
  fullName: p.name,
  avatar: p.logo,
  role: "partner_admin",
  email: p.contactEmail,
  phone: p.contactPhone,
  station: null,
  partner: { id: p.id, name: p.name, contactEmail: p.contactEmail, contactPhone: p.contactPhone },
  country: p.country?.name ? { id: String(p.country._id ?? p.country.id), name: p.country.name } : null,
  isActive: p.status === "active",
  createdAt: p.createdAt,
});

const placeOf = (u: StaffMember, only?: StaffRole): string => {
  if (only === "partner_admin") return u.country?.name ?? "—";
  if (u.role === "customer_care") return u.scopeType === "country" ? (u.country?.name ?? "—") : "All countries";
  return u.station?.name ?? u.partner?.name ?? "—";
};

type Open = { kind: "view" | "edit" | "toggle" | "reset" | "devices"; user: StaffMember };

/** Staff the signed-in person may see. `only` turns it into the page of one role. */
export function StaffDirectory({ only }: { only?: StaffRole }) {
  const viewer = useRole();
  const timezone = useTimezone();
  const isSuper = viewer === "super_admin";
  const canSwitch = isSuper || viewer === "partner_admin";
  const asPartners = only === "partner_admin";
  const canCreate = only ? creatableRoles(viewer).includes(only) : creatableRoles(viewer).length > 0;

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [filtering, setFiltering] = useState(false);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<Open | null>(null);
  const [downloading, setDownloading] = useState(false);
  const term = useDebounced(search.trim());

  const scope: StaffParams = {
    search: term || undefined,
    role: only ?? (filters.role || undefined),
    isActive: filters.isActive || undefined,
    station: filters.station || undefined,
    country: filters.country || undefined,
    partner: filters.partner || undefined,
  };
  const staff = useGetStaffQuery({ ...scope, page, limit: PER_PAGE }, { skip: asPartners });
  const partnerList = useGetPartnersQuery({ page, limit: PER_PAGE, search: scope.search, country: scope.country, isActive: scope.isActive }, { skip: !asPartners });
  // The partner list has no active and inactive totals, so they are asked for one by one
  const counting = { page: 1, limit: 1, search: scope.search, country: scope.country };
  const partnersOn = useGetPartnersQuery({ ...counting, isActive: "true" }, { skip: !asPartners });
  const partnersOff = useGetPartnersQuery({ ...counting, isActive: "false" }, { skip: !asPartners });
  const activeTotal: number | undefined = asPartners ? partnersOn.data?.meta?.total : staff.data?.meta.activeTotal;
  const inactiveTotal: number | undefined = asPartners ? partnersOff.data?.meta?.total : staff.data?.meta.inactiveTotal;
  const { isLoading, isFetching, isError } = asPartners ? partnerList : staff;
  const rows: StaffMember[] = asPartners ? ((partnerList.data?.data ?? []) as PartnerRow[]).map(partnerAsRow) : (staff.data?.data ?? []);
  const meta = asPartners ? partnerList.data?.meta : staff.data?.meta;
  const total: number = meta?.total ?? 0;

  const [loadStaff] = useLazyGetStaffQuery();
  const [loadPartners] = useLazyGetPartnersQuery();
  const [disableUser] = useDeactivateUserMutation();
  const [enableUser] = useReactivateUserMutation();
  const [disablePartner] = useDeactivatePartnerMutation();
  const [enablePartner] = useReactivatePartnerMutation();

  const showUsername = !asPartners;
  const showRole = !only;
  const placeHead = asPartners ? "Country" : only === "customer_care" ? "Works in" : only ? "Station" : "Station or partner";
  const columns = 7 + Number(showUsername) + Number(showRole);

  const restart = (f: Filters) => { setFilters(f); setPage(1); };
  const close = () => setOpen(null);

  const download = async () => {
    setDownloading(true);
    try {
      // The Partner Admins page lists organisations, so its file does too
      const all = asPartners
        ? (await allPages<PartnerRow>((p, limit) => loadPartners({ page: p, limit, search: scope.search, country: scope.country, isActive: scope.isActive }).unwrap())).map(partnerAsRow)
        : await allPages((p, limit) => loadStaff({ ...scope, page: p, limit }).unwrap());
      if (!all.length) return void toast.info("There is nothing to download for this search.");
      const head = ["Name", "Username", "Account type", "Station", "Partner", "Country", "Phone", "Email", "Status", "Created date"];
      saveFile(
        toCsv([head, ...all.map((u) => [u.fullName, u.username, ROLE_LABEL[u.role], u.station?.name, u.partner?.name, placeCountry(u), u.phone, u.email, u.isActive ? "Active" : "Inactive", tableDay(u.createdAt, timezone)])]),
        `${only ? ROLE_LABEL[only].toLowerCase().replace(/ /g, "-") : "users"}.csv`,
      );
      toast.success("List downloaded.");
    } catch {
      toast.error("The download didn't work. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  const toggle = (u: StaffMember) => {
    if (u.role === "partner_admin") return (u.isActive ? disablePartner : enablePartner)(u.partner?.id ?? "").unwrap();
    return (u.isActive ? disableUser : enableUser)(u.id).unwrap();
  };

  const user = open?.user;
  return (
    <>
      <PageTools>
        <SearchBox
          value={search}
          onChange={(v) => { setSearch(v); setPage(1); }}
          placeholder={asPartners ? "Partner name or email" : "Name, username, phone or email"}
          className="sm:[&_input]:w-[310px]"
        />
        {!(only && !isSuper && (viewer === "station_admin" || only === "customer_care")) && (
          <FilterButton onClick={() => setFiltering(true)} active={Object.entries(filters).filter(([k, v]) => v && !(only && k === "isActive")).length} />
        )}
        <DownloadButton onClick={download} loading={downloading} disabled={!rows.length} label="Download list" />
        {canCreate && (
          <PrimaryAction onClick={() => setCreating(true)}>
            {only === "station_admin" ? "Create station and admin" : only ? `Create ${ROLE_LABEL[only].toLowerCase()}` : "Create user"}
          </PrimaryAction>
        )}
      </PageTools>

      {only && (
        <CountTabs
          value={filters.isActive || "all"}
          onChange={(v) => restart({ ...filters, isActive: v === "all" ? "" : v })}
          items={[
            { id: "all", label: "All", count: activeTotal === undefined || inactiveTotal === undefined ? undefined : activeTotal + inactiveTotal },
            { id: "true", label: "Active", tone: "ok", count: activeTotal },
            { id: "false", label: "Inactive", tone: "bad", count: inactiveTotal },
          ]}
        />
      )}

      {/* Several actions would cover most of a phone screen if they stayed pinned */}
      <TableWrap stickyActions>
        <table className={only ? "min-w-[900px]" : "min-w-[1040px] [&_:is(th,td)]:!px-[10px]"} aria-busy={isFetching}>
          <thead>
            <tr>
              <th>S/N</th>
              <th>{asPartners ? "Partner" : "Name"}</th>
              {showRole && <th>Account type</th>}
              <th>{placeHead}</th>
              {showUsername && <th>Username</th>}
              <th>Email / phone</th>
              <th>Created date</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u, i) => {
              const name = u.fullName || u.username || "this account";
              return (
                <tr key={u.id}>
                  <td>{(page - 1) * PER_PAGE + i + 1}</td>
                  <td>
                    <span className="flex items-center gap-2.5">
                      <Avatar src={u.avatar} initials={initialsOf(name)} />
                      <span className="min-w-[90px] font-medium">{u.fullName || "—"}</span>
                    </span>
                  </td>
                  {showRole && <td className="whitespace-nowrap">{ROLE_LABEL[u.role]}</td>}
                  <td>{placeOf(u, only)}</td>
                  {showUsername && <td className="whitespace-nowrap">{u.username || "—"}</td>}
                  <td>
                    {u.email && <span className="block [overflow-wrap:anywhere]">{u.email}</span>}
                    {u.phone && <span className="block whitespace-nowrap">{u.phone}</span>}
                    {!u.email && !u.phone && "—"}
                  </td>
                  <td className="whitespace-nowrap">{tableDay(u.createdAt, timezone)}</td>
                  <td><StateBadge on={u.isActive}>{u.isActive ? "Active" : "Inactive"}</StateBadge></td>
                  <td>
                    <RowActions>
                      <IconAction kind="view" label={`View ${name}`} onClick={() => setOpen({ kind: "view", user: u })} />
                      <IconAction kind="edit" label={`Edit ${name}`} onClick={() => setOpen({ kind: "edit", user: u })} />
                      {u.role === "media_station" && (isSuper || viewer === "station_admin") && (
                        <IconAction icon={<MonitorSmartphone size={17} strokeWidth={1.8} />} label={`Studio devices of ${name}`} onClick={() => setOpen({ kind: "devices", user: u })} />
                      )}
                      {isSuper && (
                        <IconAction icon={<ShieldOff size={17} strokeWidth={1.8} />} label={`Reset two-step sign-in of ${name}`} onClick={() => setOpen({ kind: "reset", user: u })} />
                      )}
                      {canSwitch && (
                        <IconAction kind={u.isActive ? "disable" : "enable"} label={`${u.isActive ? "Disable" : "Enable"} ${name}`} onClick={() => setOpen({ kind: "toggle", user: u })} />
                      )}
                    </RowActions>
                  </td>
                </tr>
              );
            })}
            {!rows.length && (
              <EmptyRow colSpan={columns}>
                {isLoading ? "Loading…" : isError ? "The list could not be loaded. Please try again." : term || Object.values(filters).some(Boolean) ? "Nobody matches this search." : "No accounts yet."}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={page} totalPages={meta?.totalPage ?? 1} totalItems={total} itemLabel={asPartners ? "partners" : "users"} setPg={setPage} shown={rows.length} />

      {filtering && <FilterDialog value={filters} only={only} onClose={() => setFiltering(false)} onApply={(f) => { restart(f); setFiltering(false); }} />}
      {creating && (
        <CreateUserDialog
          only={only}
          start={(filters.role as StaffRole) || undefined}
          onClose={() => setCreating(false)}
          onCreated={() => {
            // Newest first, so a clean first page always shows the new account
            setSearch("");
            restart(NO_FILTERS);
            setCreating(false);
          }}
        />
      )}

      {open?.kind === "view" && user && (user.role === "station_admin" && user.station ? <ViewStationDetailsModal station={stationOf(user)} onClose={close} /> : <ViewUserDetailsModal user={user} onClose={close} />)}
      {open?.kind === "edit" && user && (
        user.role === "partner_admin" && user.partner ? <EditPartnerDialog partner={user.partner} onClose={close} />
        : user.role === "station_admin" && user.station ? <EditStationModal station={stationOf(user)} onClose={close} />
        : <EditUserDialog user={user} onClose={close} />
      )}
      {open?.kind === "reset" && user && <Reset2FAModal id={user.id} name={user.fullName || user.username || "this account"} onClose={close} />}
      {open?.kind === "devices" && user && <ManageStudioDevicesModal user={{ id: user.id, name: user.fullName || user.username || "This account", stationName: user.station?.name }} onClose={close} />}
      {open?.kind === "toggle" && user && <ToggleDialog user={user} run={() => toggle(user)} onClose={close} />}
    </>
  );
}

const placeCountry = (u: StaffMember) => (u.role === "customer_care" && u.scopeType !== "country" ? "All countries" : u.country?.name);

const stationOf = (u: StaffMember) => ({
  ...u.station!,
  partnerName: u.partner?.name,
  countryName: u.country?.name,
  adminUser: { id: u.id, fullName: u.fullName, username: u.username, email: u.email, phone: u.phone, isActive: u.isActive, createdAt: u.createdAt },
});

function ToggleDialog({ user, run, onClose }: { user: StaffMember; run: () => Promise<unknown>; onClose: () => void }) {
  const isPartner = user.role === "partner_admin";
  const name = (isPartner && user.partner?.name) || user.fullName || user.username || "this account";
  const what = isPartner ? "partner" : "account";
  return (
    <ConfirmDialog
      title={`${user.isActive ? "Disable" : "Enable"} ${what}`}
      action={user.isActive ? "Disable" : "Enable"}
      danger={user.isActive}
      done={`${name} is now ${user.isActive ? "inactive" : "active"}.`}
      run={run}
      onClose={onClose}
    >
      <p>{user.isActive ? "Disable" : "Enable"} <b className="font-semibold">{name}</b>?</p>
      <p className="text-muted-foreground">
        {isPartner
          ? user.isActive ? "The partner becomes inactive and its admin can no longer sign in." : "The partner becomes active and its admin can sign in again."
          : user.isActive ? "They are signed out now and cannot sign in until you enable the account again." : "They can sign in again with the same username and password."}
      </p>
    </ConfirmDialog>
  );
}
