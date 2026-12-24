"use client";

import { StatusPostDetails } from "@/components/campaigns/status-post";

export default function StatusPostDetailContent({ id }: { id: string }) {
  return <StatusPostDetails id={id} backHref="/campaigns/status-posts" backLabel="Go to Status Posts" />;
}
