"use client";

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/shared/notice";
import { DialogConfirm } from "@/components/va/dialog";
import { Panel } from "@/components/va/pieces";
import { useRole } from "@/contexts/role-context";
import { CreateAccountForm, createLabel } from "./create-user-dialog";
import type { CreateFormProps } from "./form-parts";
import { creatableRoles, type StaffRole } from "./staff";
import { StationForm, type StationCategory } from "./station-form";

/** Card with a create form and its Cancel and save buttons, for the create pages that keep their own address. */
export function CreatePanel({ back, action, children }: { back: string; action: string; children: (form: Pick<CreateFormProps, "id" | "onBusy">) => ReactNode }) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  return (
    <Panel className="max-w-[760px]">
      {children({ id, onBusy: setBusy })}
      <div className="mt-[18px] flex flex-wrap items-center justify-between gap-2.5 border-t border-border pt-[13px]">
        <Link href={back} className="inline-flex h-[37px] items-center rounded-lg border border-border px-3.5 text-sm hover:bg-tint">Cancel</Link>
        <DialogConfirm type="submit" form={id} loading={busy}>{action}</DialogConfirm>
      </div>
    </Panel>
  );
}

const NotAllowed = () => <Notice title="You can't create this account" message="Your account doesn't have access to this form. Ask the platform team if you need one." />;

export function CreateAccountPage({ role, back }: { role: StaffRole; back: string }) {
  const router = useRouter();
  const viewer = useRole();
  if (!creatableRoles(viewer).includes(role)) return <NotAllowed />;
  return (
    <CreatePanel back={back} action={createLabel(role)}>
      {(form) => <CreateAccountForm {...form} role={role} onDone={() => router.push(back)} />}
    </CreatePanel>
  );
}

const LIST: Record<StationCategory, string> = {
  radio: "/station-management/radio",
  tv: "/station-management/tv",
  channel: "/station-management/channels",
};

export function CreateStationPage({ category }: { category?: StationCategory }) {
  const router = useRouter();
  const viewer = useRole();
  if (!creatableRoles(viewer).includes("station_admin")) return <NotAllowed />;
  return (
    <CreatePanel back={category ? LIST[category] : "/users"} action={category === "channel" ? "Create channel and admin" : "Create station and admin"}>
      {(form) => <StationForm {...form} category={category} onDone={(made) => router.push(LIST[made])} />}
    </CreatePanel>
  );
}
