"use client";

import { CreateAccountPage } from "@/components/users/create-page";

export default function CreatePartnerAdminsPage() {
  return <CreateAccountPage role="partner_admin" back="/users" />;
}
