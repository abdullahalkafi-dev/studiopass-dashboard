"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { OverviewLoading } from "@/components/features/dashboard/parts";
import { useAppSelector } from "@/store/hooks";
import { getRoleHomePath } from "@/lib/role-home";

const DashboardContent = dynamic(() => import("@/components/dashboard-content"), { ssr: false, loading: () => <OverviewLoading /> });

export default function DashboardPage() {
  const router = useRouter();
  const role = useAppSelector((state) => state.auth.user?.role);
  const isPresenter = role === "presenter";

  // Presenters work from My Show; station money and calls live on this page
  useEffect(() => {
    if (isPresenter) router.replace(getRoleHomePath("presenter"));
  }, [isPresenter, router]);

  if (isPresenter) {
    return <p role="status" className="py-16 text-center text-sm text-muted-foreground">Opening My Show…</p>;
  }
  return <DashboardContent />;
}
