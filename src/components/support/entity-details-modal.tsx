"use client";

import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/shared/section-header";
import { DetailRow, DialogCancel, DialogConfirm, Field, RequiredNote, TextInput, VaDialog } from "@/components/va/dialog";
import { StateBadge } from "@/components/va/pieces";
import { GhostAction } from "@/components/va/toolbar";
import { useDeactivateUserMutation, useReactivateUserMutation, useUpdateUserMutation } from "@/features/user/userApi";
import { useTimezone } from "@/hooks/use-timezone";
import { useAppSelector } from "@/store/hooks";
import { count, money, tableDate } from "@/utils/table-format";

interface Country {
  name?: string;
  timezone?: string;
}

interface Person {
  fullName?: string;
  phone?: string;
  avatar?: string;
  countryName?: string;
  countryId?: Country | string;
  timezone?: string;
  createdAt?: string;
}

/** A search hit or the listener of a ticket: a user, a transaction, a statement or a station. */
export interface SupportEntity extends Person {
  _id: string;
  id?: string;
  /** "user", "transaction", "statement" or "station", as the search names them */
  entityType?: string;
  email?: string;
  role?: string;
  isBlocked?: boolean;
  amount?: number;
  type?: string;
  currency?: string;
  localAmount?: number;
  paymentProvider?: string;
  paymentReference?: string;
  ticket?: string;
  msisdn?: string;
  stationRef?: string;
  station?: { name?: string };
  name?: string;
  stationCode?: string;
  category?: string;
  country?: Country | string;
  user?: Person | string;
}

const TITLES = { user: "Listener profile", transaction: "Transaction details", statement: "Statement details", station: "Station details" };

const countryOf = (value?: Country | string) => (typeof value === "object" ? value : undefined);

function describePlace(e: SupportEntity) {
  const user = typeof e.user === "object" ? e.user : undefined;
  const country = countryOf(e.countryId) ?? countryOf(e.country) ?? countryOf(user?.countryId);
  return {
    name: e.countryName || country?.name || user?.countryName || "—",
    timezone: e.timezone || country?.timezone || user?.timezone || "—",
  };
}

export function EntityDetailsModal({ entity, onClose }: { entity: SupportEntity; onClose: () => void }) {
  const role = useAppSelector((s) => s.auth.user?.role);
  const timezone = useTimezone();
  const readOnly = role === "customer_care";

  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [fullName, setFullName] = useState(entity.fullName || entity.name || "");
  const [email, setEmail] = useState(entity.email || "");
  const [phone, setPhone] = useState(entity.phone || "");

  const [updateUser, { isLoading: saving }] = useUpdateUserMutation();
  const [deactivateUser, { isLoading: blocking }] = useDeactivateUserMutation();
  const [reactivateUser, { isLoading: unblocking }] = useReactivateUserMutation();

  const kind = (entity.entityType ?? (entity.ticket ? "statement" : entity.paymentReference ? "transaction" : entity.stationCode ? "station" : "user")) as keyof typeof TITLES;
  const place = describePlace(entity);
  const id = String(entity._id || entity.id);
  const owner = typeof entity.user === "object" ? entity.user.fullName || entity.user.phone : entity.user;

  const save = async () => {
    if (readOnly || !fullName.trim()) return;
    try {
      // A masked number is what this role sees, not the number: never write it back
      await updateUser({ id, fullName: fullName.trim(), email, phone: phone.includes("*") ? undefined : phone }).unwrap();
      toast.success("Profile updated.");
      onClose();
    } catch (err) {
      toast.error((err as { data?: { message?: string } })?.data?.message || "The profile was not updated.");
    }
  };

  const toggleStatus = async () => {
    if (readOnly) return;
    try {
      if (entity.isBlocked) await reactivateUser(id).unwrap();
      else await deactivateUser(id).unwrap();
      toast.success(entity.isBlocked ? "User reactivated." : "User blocked.");
      onClose();
    } catch {
      toast.error("The account status was not changed. Please try again.");
    }
  };

  const rows: [string, ReactNode][] =
    kind === "user"
      ? [
          ["Country", place.name],
          ["Time zone", place.timezone],
          ["Email", entity.email || "—"],
          ["Phone", entity.phone || "—"],
          ["Member since", tableDate(entity.createdAt, timezone)],
          ...(entity.isBlocked === undefined
            ? []
            : ([["Account status", <StateBadge key="s" on={!entity.isBlocked}>{entity.isBlocked ? "Inactive" : "Active"}</StateBadge>]] as [string, ReactNode][])),
          ["Account ID", id],
        ]
      : kind === "transaction"
        ? [
            ["Transaction ID", id],
            ["Credits", count(entity.amount)],
            ...(entity.localAmount !== undefined ? ([["Amount paid", money(entity.localAmount, entity.currency)]] as [string, ReactNode][]) : []),
            ["Type", <span key="t" className="capitalize">{String(entity.type ?? "—").replace(/_/g, " ")}</span>],
            ["Payment provider", entity.paymentProvider || "—"],
            ["Payment reference", entity.paymentReference || "—"],
            ["Country", place.name],
            ["Date", tableDate(entity.createdAt, timezone)],
            ["User", owner || "—"],
          ]
        : kind === "statement"
          ? [
              ["Ticket code", entity.ticket],
              ["MSISDN", entity.msisdn || "—"],
              ["Interaction type", entity.type || "—"],
              ["Station", entity.station?.name || "—"],
              ["Station reference", entity.stationRef || "—"],
              ["Country", place.name],
              ["Created", tableDate(entity.createdAt, timezone)],
            ]
          : [
              ["Station name", entity.name],
              ["Station code", entity.stationCode || "—"],
              ["Category", <span key="c" className="capitalize">{entity.category || "—"}</span>],
              ["Country", place.name],
            ];

  if (editing) {
    return (
      <VaDialog
        title="Edit profile"
        onClose={() => setEditing(false)}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        footer={
          <>
            <DialogCancel onClick={() => setEditing(false)} />
            <DialogConfirm type="submit" loading={saving} disabled={!fullName.trim()}>Save changes</DialogConfirm>
          </>
        }
      >
        <RequiredNote />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Full name" required>
            <TextInput value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </Field>
          <Field label="Email address">
            <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Phone number">
            <TextInput value={phone} disabled={(entity.phone ?? "").includes("*")} onChange={(e) => setPhone(e.target.value)} />
          </Field>
        </div>
      </VaDialog>
    );
  }

  const canChange = kind === "user" && !readOnly;
  return (
    <>
      <VaDialog
        title={TITLES[kind]}
        onClose={onClose}
        footer={
          canChange ? (
            <>
              <DialogCancel onClick={onClose} />
              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <GhostAction onClick={() => setEditing(true)}>Edit</GhostAction>
                {entity.isBlocked ? (
                  <DialogConfirm onClick={() => setConfirming(true)}>Reactivate account</DialogConfirm>
                ) : (
                  <DialogConfirm tone="danger" onClick={() => setConfirming(true)}>Block account</DialogConfirm>
                )}
              </div>
            </>
          ) : undefined
        }
      >
        {kind === "user" && (
          <div className="flex min-w-0 items-center gap-3">
            <Avatar src={entity.avatar} initials={(entity.fullName || entity.email || "U")[0]} />
            <div className="min-w-0">
              <p className="font-semibold [overflow-wrap:anywhere]">{entity.fullName || "—"}</p>
              <p className="text-xs capitalize text-muted-foreground">{(entity.role || "user").replace(/_/g, " ")}</p>
            </div>
          </div>
        )}
        <div>
          {rows.map(([label, value]) => (
            <DetailRow key={label} label={label}>{value}</DetailRow>
          ))}
        </div>
      </VaDialog>
      {confirming && (
        <VaDialog
          title={entity.isBlocked ? "Reactivate this account?" : "Block this account?"}
          size="sm"
          onClose={() => setConfirming(false)}
          footer={
            <>
              <DialogCancel onClick={() => setConfirming(false)} />
              <DialogConfirm tone={entity.isBlocked ? "primary" : "danger"} loading={blocking || unblocking} onClick={toggleStatus}>
                {entity.isBlocked ? "Reactivate" : "Block"}
              </DialogConfirm>
            </>
          }
        >
          <p className="text-sm">{entity.fullName || "This user"} {entity.isBlocked ? "will be able to use the account again." : "will not be able to use the account until it is reactivated."}</p>
        </VaDialog>
      )}
    </>
  );
}
