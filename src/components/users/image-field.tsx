"use client";

import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { toast } from "sonner";
import { ImageCropModal } from "@/components/shared/image-crop-modal";
import { GhostAction } from "@/components/va/toolbar";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_MB = 20;

const KIND = {
  logo: { aspect: 1, hint: "500 × 500 px works best (square, PNG with a clear background). Up to 20 MB.", box: "h-[104px] w-[104px]" },
  cover: { aspect: 16 / 9, hint: "1600 × 900 px works best (16:9). Up to 20 MB.", box: "aspect-video w-full max-w-[320px]" },
};

export interface PickedImage {
  file: File;
  url: string;
}

/** Picks a station logo or cover photo, checks it and opens the crop dialog. */
export function ImageField({
  kind,
  label,
  required,
  current,
  value,
  onChange,
  error,
}: {
  kind: keyof typeof KIND;
  label: string;
  required?: boolean;
  /** Picture already saved on the server */
  current?: string | null;
  value: PickedImage | null;
  onChange: (image: PickedImage | null) => void;
  error?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<PickedImage | null>(null);
  const { aspect, hint, box } = KIND[kind];
  const shown = value?.url ?? current;
  const choose = () => input.current?.click();

  const read = (file?: File) => {
    if (!file) return;
    if (!TYPES.includes(file.type)) return void toast.error("Choose a JPG, PNG or WebP picture.");
    if (file.size > MAX_MB * 1024 * 1024) return void toast.error(`The picture must be ${MAX_MB} MB or smaller.`);
    const reader = new FileReader();
    reader.onload = () => setSource({ file, url: reader.result as string });
    reader.onerror = () => toast.error("The picture could not be read. Try another one.");
    reader.readAsDataURL(file);
  };

  return (
    <div className="grid min-w-0 content-start gap-1 text-[13px] font-medium">
      <span>
        {label} {required && <span className="font-bold text-[#bf233c] dark:text-[#ff94a8]" aria-hidden="true">*</span>}
      </span>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={choose}
          aria-label={shown ? `Change ${label.toLowerCase()}` : `Choose ${label.toLowerCase()}`}
          className={`${box} grid place-items-center overflow-hidden rounded-lg border border-dashed bg-background text-muted-foreground hover:bg-tint ${error ? "border-danger-ink" : "border-border"}`}
        >
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus size={22} aria-hidden="true" />
          )}
        </button>
        <span className="flex flex-wrap gap-2">
          <GhostAction onClick={choose}>{shown ? "Change" : "Choose picture"}</GhostAction>
          {value && <GhostAction onClick={() => onChange(null)}>{current ? "Undo" : "Remove"}</GhostAction>}
        </span>
      </div>
      {error ? (
        <span role="alert" className="text-xs font-normal text-danger-ink">{error}</span>
      ) : (
        <span className="text-xs font-normal text-muted-foreground">{hint}</span>
      )}
      <input
        ref={input}
        type="file"
        accept={TYPES.join(",")}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          read(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <ImageCropModal
        isOpen={!!source}
        imageSrc={source?.url ?? null}
        file={source?.file ?? null}
        aspect={aspect}
        title={`Crop ${label.toLowerCase()}`}
        recommendedHint={hint}
        onCropComplete={(file, url) => {
          onChange({ file, url });
          setSource(null);
        }}
        onCancel={() => setSource(null)}
      />
    </div>
  );
}
