"use client";

import { ConfirmDialog } from "@/components/users/confirm-dialog";
import { useResetUser2FAMutation } from "@/features/auth/authApi";

/** `id` may be a user, partner or station id. */
export function Reset2FAModal({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const [reset] = useResetUser2FAMutation();
  return (
    <ConfirmDialog title="Reset two-step sign-in" action="Reset" done={`Two-step sign-in was reset for ${name}.`} run={() => reset(id).unwrap()} onClose={onClose}>
      <p>Remove the authenticator app from <b className="font-semibold">{name}</b>?</p>
      <p className="text-muted-foreground">They can then sign in without a code and will need to set up the app again.</p>
    </ConfirmDialog>
  );
}
