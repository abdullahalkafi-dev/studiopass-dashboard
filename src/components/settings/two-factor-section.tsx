"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { TwoFactorSetupModal } from "@/components/auth/two-factor-setup-modal";
import { ToneBadge } from "@/components/va/pieces";
import { useInit2FASetupMutation, useSetup2FAEnableMutation } from "@/features/auth/authApi";
import { updateUser } from "@/features/auth/authSlice";
import { useGetMyProfileQuery } from "@/features/user/userApi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { SaveButton, serverMessage } from "./controls";

/** Turning it off is not offered: the server only allows a reset by a Super Admin. */
export function TwoFactorSection() {
  const dispatch = useAppDispatch();
  const savedOn = useAppSelector((s) => s.auth.user?.twoFactorEnabled);
  const { data: profile, refetch } = useGetMyProfileQuery();
  const [setup, setSetup] = useState<{ secret: string; qrCode: string } | null>(null);
  const [justEnabled, setJustEnabled] = useState(false);
  const [startSetup, { isLoading: starting }] = useInit2FASetupMutation();
  const [enable, { isLoading: enabling }] = useSetup2FAEnableMutation();
  const on = justEnabled || Boolean(profile?.data?.twoFactorEnabled ?? savedOn);
  const startButton = useRef<HTMLButtonElement>(null);

  // The button was disabled while the code was fetched, so the dialog cannot hand focus back to it
  const close = () => {
    setSetup(null);
    requestAnimationFrame(() => startButton.current?.focus());
  };

  const start = async () => {
    try {
      const result = await startSetup().unwrap();
      if (result.data) setSetup(result.data);
    } catch (err) {
      toast.error(serverMessage(err, "Two-factor setup could not be started. Please try again."));
    }
  };

  const verify = async (code: string) => {
    try {
      const result = await enable({ code }).unwrap();
      if (!result.success) return;
      dispatch(updateUser({ twoFactorEnabled: true }));
      setJustEnabled(true);
      setSetup(null);
      void refetch();
      toast.success("Two-factor sign in is on.");
    } catch (err) {
      toast.error(serverMessage(err, "That code did not work. Please try again."));
    }
  };

  return (
    <section className="mt-7 border-t border-border pt-5">
      <h2 className="flex flex-wrap items-center gap-2.5 text-[17px] font-semibold leading-[25.5px] tracking-[-0.25px]">
        Two-factor sign in
        <ToneBadge tone={on ? "ok" : "off"}>{on ? "On" : "Off"}</ToneBadge>
      </h2>
      <p className="mb-4 mt-1.5 text-[13px] text-muted-foreground">
        {on
          ? "You enter a code from your authenticator app each time you sign in. This stays on. If you lose your phone, a Super Admin can reset it."
          : "Add a code from an authenticator app to your sign in. Works with Google Authenticator, Microsoft Authenticator and Authy."}
      </p>
      {!on && (
        <SaveButton ref={startButton} type="button" onClick={start} loading={starting}>
          Set up authenticator
        </SaveButton>
      )}
      {setup && <TwoFactorSetupModal qrCode={setup.qrCode} secret={setup.secret} isLoading={enabling} onVerify={verify} isSettingsMode onClose={close} />}
    </section>
  );
}
