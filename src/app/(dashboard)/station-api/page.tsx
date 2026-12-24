"use client";

import dynamic from "next/dynamic";

const StationApiContent = dynamic(() => import("@/components/station-api-content"), {
  ssr: false,
  loading: () => (
    <p className="py-10 text-sm text-muted-foreground">Loading Station API…</p>
  ),
});

export default function StationApiPage() {
  return <StationApiContent />;
}
