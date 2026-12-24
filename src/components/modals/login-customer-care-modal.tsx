"use client";

import { DetailRow, VaDialog } from "@/components/va/dialog";

interface LoginCustomerCareModalProps {
  open: boolean;
  onClose: () => void;
}

export function LoginCustomerCareModal({ open, onClose }: LoginCustomerCareModalProps) {
  return (
    <VaDialog open={open} title="Customer Care" onClose={onClose}>
      <p className="text-sm text-muted-foreground">
        StudioPass accounts are created by an administrator. Contact us if you can&apos;t sign in, need your authenticator reset, or need an account.
      </p>
      <div>
        <DetailRow label="Email">
          <a href="mailto:support@studiopass.africa" className="text-link hover:underline">support@studiopass.africa</a>
        </DetailRow>
        <DetailRow label="Helpline">+256 700 000 000 / +880 1700 000000</DetailRow>
        <DetailRow label="Hours">Mon to Sat, 08:00 AM to 10:00 PM (EAT / BST)</DetailRow>
      </div>
    </VaDialog>
  );
}
