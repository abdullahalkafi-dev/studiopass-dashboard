import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { Notice, NOTICE_BUTTON } from "@/components/shared/notice";

export default function DashboardNotFound() {
  return (
    <Notice icon={<FileQuestion size={24} />} title="Page not found" message="This page does not exist or was moved.">
      <Link href="/" className={NOTICE_BUTTON.main}>Back to the dashboard</Link>
    </Notice>
  );
}
