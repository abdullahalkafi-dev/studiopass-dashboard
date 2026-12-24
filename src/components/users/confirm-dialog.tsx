"use client";

import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { DialogCancel, DialogConfirm, VaDialog } from "@/components/va/dialog";
import { serverMessage } from "./staff";

/** Asks before an action, runs it and says how it went. The dialog stays open when it fails. */
export function ConfirmDialog({
  title,
  children,
  action,
  done,
  danger = true,
  run,
  onClose,
}: {
  title: string;
  children: ReactNode;
  action: string;
  done: string;
  danger?: boolean;
  run: () => Promise<unknown>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    try {
      await run();
      toast.success(done);
      onClose();
    } catch (e) {
      toast.error(serverMessage(e, "That didn't work. Please try again."));
      setBusy(false);
    }
  };
  return (
    <VaDialog
      title={title}
      size="sm"
      onClose={onClose}
      footer={
        <>
          <DialogCancel onClick={onClose} disabled={busy} />
          <DialogConfirm onClick={confirm} loading={busy} tone={danger ? "danger" : "primary"}>{action}</DialogConfirm>
        </>
      }
    >
      <div className="space-y-2 text-sm leading-relaxed">{children}</div>
    </VaDialog>
  );
}
