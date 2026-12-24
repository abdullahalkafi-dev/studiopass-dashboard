"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { PasswordInput, evaluatePassword } from "@/components/shared/password-strength-input";
import { RequiredNote } from "@/components/va/dialog";
import { useChangePasswordMutation } from "@/features/auth/authApi";
import { FormError, SaveButton, serverMessage } from "./controls";
import { TwoFactorSection } from "./two-factor-section";

const LABEL = "[&>label]:text-sm [&>label]:font-normal gap-0.5";

/** Own password and own two-factor sign in. `active` is true while its tab is open. */
export function PasswordPanel({ active }: { active: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [tried, setTried] = useState(false);
  const [wrongCurrent, setWrongCurrent] = useState("");
  const [failure, setFailure] = useState("");
  const [changePassword, { isLoading }] = useChangePasswordMutation();

  useEffect(() => {
    if (!active) return;
    formRef.current?.scrollIntoView({ block: "nearest" });
    // On a phone this would open the keyboard over the form
    if (window.matchMedia("(pointer: fine)").matches) formRef.current?.querySelector("input")?.focus({ preventScroll: true });
  }, [active]);

  const nextOk = evaluatePassword(next).isValid;
  const mismatch = !!again && again !== next;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    setFailure("");
    if (!current || !nextOk || again !== next) return;
    try {
      await changePassword({ currentPassword: current, newPassword: next }).unwrap();
      setCurrent("");
      setNext("");
      setAgain("");
      setTried(false);
      toast.success("Password changed.");
    } catch (err) {
      const message = serverMessage(err, "The password could not be changed. Please try again.");
      if (/current password/i.test(message)) setWrongCurrent(message);
      else setFailure(message);
    }
  };

  return (
    <>
      <form ref={formRef} onSubmit={submit} noValidate className="grid scroll-mt-24 gap-4">
        <div className="pt-0.5"><RequiredNote /></div>
        <PasswordInput
          id="current-password"
          label="Current password"
          required
          containerClassName={LABEL}
          autoComplete="current-password"
          value={current}
          onChange={(e) => { setCurrent(e.target.value); setWrongCurrent(""); }}
          error={wrongCurrent || (tried && !current ? "Enter your current password." : undefined)}
        />
        <PasswordInput
          id="new-password"
          label="New password"
          required
          containerClassName={LABEL}
          autoComplete="new-password"
          showStrength
          value={next}
          onChange={(e) => setNext(e.target.value)}
          hint={next ? undefined : "At least 8 characters with an uppercase letter, a lowercase letter, a number and a symbol."}
          error={tried && !nextOk ? (next ? "The new password does not meet every requirement yet." : "Enter a new password.") : undefined}
        />
        <PasswordInput
          id="confirm-password"
          label="Confirm new password"
          required
          containerClassName={LABEL}
          autoComplete="new-password"
          value={again}
          onChange={(e) => setAgain(e.target.value)}
          error={mismatch ? "The passwords do not match." : tried && !again ? "Enter the new password again." : undefined}
        />
        <FormError>{failure}</FormError>
        <SaveButton loading={isLoading}>Change password</SaveButton>
      </form>
      <TwoFactorSection />
    </>
  );
}
