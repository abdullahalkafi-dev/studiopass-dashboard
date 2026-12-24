"use client";

import { StaffDirectory } from "@/components/users/staff-directory";

export default function PartnerAdminsContent() {
  return <StaffDirectory only="partner_admin" />;
}
