"use client";

import { VaDialog } from "@/components/va/dialog";

interface ImageModalProps {
  src: string | null;
  alt?: string;
  onClose: () => void;
}

export function ImageModal({ src, alt = "Profile picture", onClose }: ImageModalProps) {
  if (!src) return null;
  return (
    <VaDialog title={alt} onClose={onClose}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="mx-auto max-h-[72dvh] max-w-full rounded-lg object-contain" />
    </VaDialog>
  );
}
