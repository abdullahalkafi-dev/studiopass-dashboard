"use client";

import { useRouter } from "next/navigation";
import { ShowForm } from "@/components/shows/show-form";
import { CreatePanel } from "@/components/users/create-page";

export default function CreateShowPage() {
  const router = useRouter();
  const list = "/station-management/shows";
  return (
    <CreatePanel back={list} action="Create show">
      {(form) => <ShowForm {...form} onDone={() => router.push(list)} />}
    </CreatePanel>
  );
}
