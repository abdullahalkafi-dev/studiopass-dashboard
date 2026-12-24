"use client";

import { Notice, NOTICE_BUTTON } from "@/components/shared/notice";
import Link from "next/link";

/** Shown instead of a page the signed-in role / station type does not use */
export function FeatureUnavailable({
  title,
  message,
  backHref,
  backLabel,
}: {
  title: string;
  message: string;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <Notice title={title} message={message}>
      {backHref && <Link href={backHref} className={NOTICE_BUTTON.quiet}>{backLabel || "Go back"}</Link>}
    </Notice>
  );
}
