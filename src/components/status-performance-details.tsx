"use client";

import { StatusPostDetails } from "@/components/campaigns/status-post";

export default function StatusPerformanceDetails({ id }: { id: string }) {
  return <StatusPostDetails id={id} backHref="/campaigns/status-performance" backLabel="Go to Status Performance" />;
}
