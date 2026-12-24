"use client";

import { useEffect, useMemo } from "react";
import { ImagePlus } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/va/dialog";
import { IconAction } from "@/components/va/pieces";
import { resolveUrl } from "@/lib/utils";

/**
 * Optional banner photo for a challenge (shown on the challenge card in the app).
 * The parent keeps the picked File and uploads it after the challenge is saved.
 * `existing` is the stored path (edit page); `onRemove` clears it.
 */
export function ChallengeBannerField({
  file,
  onFileChange,
  existing,
  onRemove,
  disabled,
}: {
  file: File | null;
  onFileChange: (file: File | null) => void;
  existing?: string | null;
  onRemove?: () => void;
  disabled?: boolean;
}) {
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const shown = preview || resolveUrl(existing) || null;

  const pick = (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast.error("Choose an image file.");
      return;
    }
    onFileChange(f);
  };

  return (
    <Field label="Banner image" htmlFor="challenge-banner" hint="Optional. Landscape, 1600 × 900 px works best. Shown at the top of the challenge card in the app.">
      <div className="flex items-start gap-2">
        <span
          className="relative block aspect-[16/9] w-full max-w-[400px] overflow-hidden rounded-lg border border-dashed border-border focus-within:border-ring hover:bg-tint"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!disabled) pick(e.dataTransfer.files?.[0]);
          }}
        >
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown} alt="Challenge banner" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center font-normal text-muted-foreground">
              <ImagePlus size={22} />
              Choose or drop an image
            </span>
          )}
          <input
            id="challenge-banner"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={disabled}
            title={shown ? "Change banner" : "Choose banner"}
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </span>
        {shown && <IconAction kind="delete" label="Remove banner" disabled={disabled} onClick={() => (file ? onFileChange(null) : onRemove?.())} />}
      </div>
    </Field>
  );
}
