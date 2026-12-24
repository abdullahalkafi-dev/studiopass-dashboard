"use client";

import { useState, type ChangeEvent } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { ImageCropModal } from "@/components/shared/image-crop-modal";
import { cn, resolveUrl } from "@/lib/utils";

const MAX_BYTES = 20 * 1024 * 1024;

export interface PickedPhoto {
  preview: string;
  /** null once it is saved */
  file: File | null;
}

/** Dashed upload tile with the current picture. A new picture is cropped first and sent with "Save changes". */
export function PhotoTile({
  label,
  current,
  picked,
  onPick,
  cropTitle,
  cropHint,
  aspect = 1,
  shape = "square",
  className,
}: {
  label: string;
  current?: string | null;
  picked: PickedPhoto | null;
  onPick: (photo: PickedPhoto | null) => void;
  cropTitle: string;
  cropHint: string;
  aspect?: number;
  shape?: "round" | "square" | "wide";
  className?: string;
}) {
  const [source, setSource] = useState<{ src: string; file: File } | null>(null);
  const image = resolveUrl(picked?.preview ?? current);
  const unsaved = !!picked?.file;

  const choose = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      toast.error("Choose a PNG, JPG or WebP picture.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("The picture must be 20 MB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setSource({ src: String(reader.result), file });
    reader.onerror = () => toast.error("The picture could not be read. Try another one.");
    reader.readAsDataURL(file);
  };

  return (
    <div className={cn("relative min-w-0", className)}>
      <label
        title={image ? `Change ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`}
        className="flex cursor-pointer flex-col rounded-[11px] border border-dashed border-border bg-background p-2 text-xs text-muted-foreground focus-within:border-ring hover:border-ring"
      >
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={choose} aria-label={image ? `Change ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`} />
        <span
          className={cn(
            "mx-auto grid h-[63px] place-items-center overflow-hidden bg-card text-[#1e3556] dark:text-[#84cfff]",
            shape === "wide" ? "w-28 rounded-lg" : "w-[63px]",
            shape === "square" && image ? "rounded-lg" : shape !== "wide" && "rounded-full",
          )}
        >
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt={label} className="h-full w-full object-cover" />
          ) : (
            <Plus size={19} />
          )}
        </span>
        <span className="truncate">{label}{unsaved && " · not saved yet"}</span>
      </label>
      {unsaved && (
        <button type="button" onClick={() => onPick(null)} className="absolute right-2 top-2 inline-flex h-[33px] items-center rounded-lg border border-border bg-card px-2.5 text-xs text-foreground hover:bg-tint">
          Undo
        </button>
      )}
      <ImageCropModal
        isOpen={!!source}
        imageSrc={source?.src ?? null}
        file={source?.file ?? null}
        aspect={aspect}
        cropShape={shape === "round" ? "round" : "rect"}
        title={cropTitle}
        recommendedHint={cropHint}
        onCropComplete={(file, preview) => {
          onPick({ file, preview });
          setSource(null);
        }}
        onCancel={() => setSource(null)}
      />
    </div>
  );
}
