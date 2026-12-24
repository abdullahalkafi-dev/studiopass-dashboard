"use client";

import dynamic from "next/dynamic";

const SettingsContent = dynamic(() => import("@/components/settings-content"), {
  ssr: false,
  loading: () => (
    <p className="py-10 text-sm text-muted-foreground">Loading settings…</p>
  ),
});

export default function SettingsPage() {
  return <SettingsContent />;
}
