"use client";

import { CreateAccountPage } from "@/components/users/create-page";

export default function CreatePresentersPage() {
  return <CreateAccountPage role="presenter" back="/users" />;
}
