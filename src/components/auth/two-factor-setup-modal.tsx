"use client";

import { useState, type FormEvent } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { DialogCancel, DialogConfirm, VaDialog } from "@/components/va/dialog";
import { CodeField, StepButton } from "./code-field";

interface TwoFactorSetupModalProps {
  qrCode: string;
  secret: string;
  isLoading: boolean;
  onVerify: (code: string) => Promise<void>;
  /** Opened from Settings: shown as a dialog. Otherwise it is a step inside the login card. */
  isSettingsMode?: boolean;
  onClose?: () => void;
}

export function TwoFactorSetupModal({ qrCode, secret, isLoading, onVerify, isSettingsMode = false, onClose }: TwoFactorSetupModalProps) {
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const ready = code.length === 6;

  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      toast.success("Key copied.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("The key could not be copied. Select it and copy it by hand.");
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (ready && !isLoading) await onVerify(code);
  };

  const steps = (
    <>
      <p className="text-sm text-muted-foreground">Scan this code with Google Authenticator, Microsoft Authenticator or Authy.</p>
      <div className="flex flex-col items-center gap-4 rounded-[11px] border border-border bg-background p-4 min-[420px]:flex-row">
        {qrCode && (
          <div className="shrink-0 rounded-lg border border-border bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrCode} alt="QR code for your authenticator app" className="h-32 w-32 object-contain" />
          </div>
        )}
        <div className="w-full min-w-0 flex-1">
          <p className="text-[13px] font-medium">Can&apos;t scan? Enter this key</p>
          <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-border bg-card py-1.5 pl-[13px] pr-1.5">
            <code className="min-w-0 flex-1 select-all break-all font-sans text-[13px] tracking-wide text-foreground">{secret}</code>
            <button type="button" onClick={copyKey} aria-label="Copy key" title="Copy key" className="grid h-[33px] w-[33px] shrink-0 place-items-center rounded-lg border border-border hover:bg-tint">
              {copied ? <Check size={17} className="text-[#199967]" /> : <Copy size={17} />}
            </button>
          </div>
        </div>
      </div>
      <CodeField value={code} onChange={setCode} disabled={isLoading} label="6-digit code from the app" />
    </>
  );

  if (isSettingsMode) {
    return (
      <VaDialog
        title="Set up two-factor sign in"
        onClose={onClose ?? (() => {})}
        onSubmit={submit}
        footer={
          <>
            <DialogCancel onClick={onClose}>Cancel</DialogCancel>
            <DialogConfirm type="submit" loading={isLoading} disabled={!ready}>Verify and turn on</DialogConfirm>
          </>
        }
      >
        {steps}
      </VaDialog>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-[18px]">
      <h1 className="text-center text-xl font-semibold tracking-[-0.25px]">Set up two-factor sign in</h1>
      {steps}
      <StepButton loading={isLoading} disabled={!ready}>{isLoading ? "Checking..." : "Verify and turn on"}</StepButton>
    </form>
  );
}
