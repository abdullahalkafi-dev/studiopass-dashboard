"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft } from "lucide-react";
import { CodeField, StepButton } from "./code-field";

interface TwoFactorVerifyModalProps {
  isLoading: boolean;
  onVerify: (code: string) => Promise<void>;
  onBackToLogin: () => void;
}

export function TwoFactorVerifyModal({ isLoading, onVerify, onBackToLogin }: TwoFactorVerifyModalProps) {
  const [code, setCode] = useState("");
  const ready = code.length === 6;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (ready && !isLoading) await onVerify(code);
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-[18px]">
      <div className="text-center">
        <h1 className="text-xl font-semibold tracking-[-0.25px]">Two-factor sign in</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Enter the code shown in your authenticator app.</p>
      </div>
      <CodeField value={code} onChange={setCode} disabled={isLoading} label="6-digit code" />
      <StepButton loading={isLoading} disabled={!ready}>{isLoading ? "Checking..." : "Verify and sign in"}</StepButton>
      <button type="button" onClick={onBackToLogin} disabled={isLoading} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg text-sm text-link hover:bg-tint disabled:opacity-45">
        <ArrowLeft size={17} />
        Back to sign in
      </button>
    </form>
  );
}
