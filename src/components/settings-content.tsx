"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { AccountPanel } from "@/components/settings/account-panel";
import { NotificationPreferences } from "@/components/settings/notification-preferences";
import { PasswordPanel } from "@/components/settings/password-panel";
import { SecurityPanel } from "@/components/settings/security-panel";
import { ButtonTabs, type TabItem } from "@/components/va/pieces";
import { useRole } from "@/contexts/role-context";

type Section = "account" | "password" | "notification" | "security";

export default function SettingsContent() {
  const role = useRole();
  const router = useRouter();
  const asked = useSearchParams().get("section");

  const tabs: TabItem<Section>[] = [
    { id: "account", label: "Account Settings" },
    { id: "notification", label: "Notification Settings" },
    { id: "password", label: "Password and 2FA" },
    ...(role === "super_admin" ? [{ id: "security" as const, label: "Security" }] : []),
  ];
  const section = tabs.find((t) => t.id === asked)?.id ?? "account";
  const open = (id: Section) => router.replace(id === "account" ? "/settings" : `/settings?section=${id}`, { scroll: false });

  return (
    <>
      <ButtonTabs items={tabs} value={section} onChange={open} />
      <div className="pb-4 pt-[18px] sm:px-4">
        {/* Kept mounted so unsaved typing survives a look at another tab */}
        <div hidden={section !== "account"} className="max-w-[648px]"><AccountPanel /></div>
        <div hidden={section !== "password"} className="max-w-[648px]"><PasswordPanel active={section === "password"} /></div>
        {section === "notification" && <div className="max-w-[648px]"><NotificationPreferences /></div>}
        {section === "security" && <SecurityPanel />}
      </div>
    </>
  );
}
