"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { PasswordInput } from "@/components/shared/password-strength-input";
import { DialogCancel, DialogConfirm, Field, RequiredNote, SelectInput, TextInput, VaDialog } from "@/components/va/dialog";
import { useCreateKeyMutation, useRevealKeyMutation, type StationApiKey } from "@/features/station-api/stationApiKeyApi";
import { CodeBlock } from "./code-block";

export function errorText(err: unknown, fallback: string): string {
  const message = (err as { data?: { message?: unknown } } | undefined)?.data?.message;
  return typeof message === "string" && message ? message : fallback;
}

function Failure({ children }: { children: ReactNode }) {
  return children ? <p role="alert" className="text-[13px] text-danger-ink">{children}</p> : null;
}

export function CreateKeyDialog({ stationId, onClose, onCreated }: { stationId: string; onClose: () => void; onCreated: (key: string) => void }) {
  const [name, setName] = useState("");
  const [type, setType] = useState<StationApiKey["type"]>("production");
  const [failure, setFailure] = useState("");
  const [createKey, { isLoading }] = useCreateKeyMutation();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setFailure("");
    try {
      const created = await createKey({ stationId, name: name.trim(), type }).unwrap();
      onCreated(created.key ?? "");
    } catch (err) {
      setFailure(errorText(err, "The key could not be created. Please try again."));
    }
  };

  return (
    <VaDialog
      title="Create API key"
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <DialogCancel onClick={onClose} />
          <DialogConfirm type="submit" loading={isLoading} disabled={!name.trim()}>Create key</DialogConfirm>
        </>
      }
    >
      <RequiredNote />
      <Field label="Key name" required>
        <TextInput data-autofocus value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="For example Studio screen" />
      </Field>
      <Field label="Type" required>
        <SelectInput value={type} onChange={(e) => setType(e.target.value as StationApiKey["type"])}>
          <option value="production">Production</option>
          <option value="sandbox">Sandbox</option>
        </SelectInput>
      </Field>
      <Failure>{failure}</Failure>
    </VaDialog>
  );
}

/** Shown once after a key is created or regenerated. */
export function NewKeyDialog({ value, onClose }: { value: string; onClose: () => void }) {
  return (
    <VaDialog title="Your API key" onClose={onClose} footer={<><span /><DialogConfirm onClick={onClose}>Done</DialogConfirm></>}>
      <p className="text-sm text-muted-foreground">Copy the key now and keep it private. If you lose it, regenerate it to get a new one.</p>
      <CodeBlock code={value} copyLabel="Copy API key" wrap />
    </VaDialog>
  );
}

export function RevealKeyDialog({ apiKey, onClose }: { apiKey: StationApiKey; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState("");
  const [failure, setFailure] = useState("");
  const [reveal, { isLoading }] = useRevealKeyMutation();

  if (shown) return <NewKeyDialog value={shown} onClose={onClose} />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    setFailure("");
    try {
      const result = await reveal({ id: apiKey._id, password: password.trim() }).unwrap();
      setPassword("");
      setShown(result.key);
    } catch (err) {
      setFailure(errorText(err, "The key could not be shown. Please try again."));
    }
  };

  return (
    <VaDialog
      title={`Show "${apiKey.name}"`}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <DialogCancel onClick={onClose} />
          <DialogConfirm type="submit" loading={isLoading} disabled={!password.trim()}>Show key</DialogConfirm>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">Enter your own password to see this key.</p>
      <PasswordInput
        label="Password"
        required
        data-autofocus
        autoComplete="current-password"
        value={password}
        onChange={(e) => { setPassword(e.target.value); setFailure(""); }}
        error={failure || undefined}
      />
    </VaDialog>
  );
}

/** Asked before a key stops working. */
export function ConfirmKeyDialog({ title, children, action, danger, loading, onConfirm, onClose }: { title: string; children: ReactNode; action: string; danger?: boolean; loading: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <VaDialog
      size="sm"
      title={title}
      onClose={onClose}
      footer={
        <>
          <DialogCancel onClick={onClose} disabled={loading} />
          <DialogConfirm onClick={onConfirm} loading={loading} tone={danger ? "danger" : "primary"}>{action}</DialogConfirm>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">{children}</p>
    </VaDialog>
  );
}
