"use client";

import { ImagePlus, Loader2 } from "lucide-react";
import { IconAction } from "@/components/va/pieces";
import { resolveUrl } from "@/lib/utils";

/** Re-saves a picture as WebP so option and nominee photos stay small. */
export function toWebp(file: File, name: string): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext("2d")?.drawImage(img, 0, 0);
      canvas.toBlob((blob) => (blob ? resolve(new File([blob], name, { type: "image/webp" })) : reject(new Error("no blob"))), "image/webp", 0.65);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("not an image"));
    };
    img.src = url;
  });
}

/** Small square photo with add and remove, used next to poll options and nominees. */
export function PhotoPicker({ label, value, uploading, onPick, onRemove }: { label: string; value?: string; uploading?: boolean; onPick: (file: File) => void; onRemove: () => void }) {
  if (value) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={resolveUrl(value)} alt={label} className="h-[45px] w-[45px] rounded-lg border border-border object-cover" />
        <IconAction kind="delete" label={`Remove ${label}`} onClick={onRemove} />
      </span>
    );
  }
  return (
    <label className="relative inline-flex h-[45px] shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border px-3 text-[13px] font-medium text-muted-foreground focus-within:border-ring hover:bg-tint">
      {uploading ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
      {uploading ? "Uploading" : "Photo"}
      <input
        type="file"
        accept="image/*"
        aria-label={`Add ${label}`}
        disabled={uploading}
        className="absolute inset-0 cursor-pointer opacity-0"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onPick(file);
        }}
      />
    </label>
  );
}
