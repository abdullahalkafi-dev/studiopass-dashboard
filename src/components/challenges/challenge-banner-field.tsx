"use client";

import { useEffect, useMemo, useRef } from "react";
import { ImagePlus, X } from "lucide-react";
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
  const inputRef = useRef<HTMLInputElement>(null);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const shown = preview || resolveUrl(existing) || null;

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return;
    onFileChange(f);
  };

  return (
    <div>
      <label className="block text-xs font-medium text-foreground mb-1.5">Banner Image (Optional)</label>
      <div
        className="relative w-full aspect-[16/9] max-h-56 rounded-xl border border-dashed border-border bg-muted/40 overflow-hidden cursor-pointer hover:border-[#02B2FF] transition-colors"
        onClick={() => !disabled && inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!disabled) pick(e.dataTransfer.files?.[0]);
        }}
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="Challenge banner" className="w-full h-full object-cover" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImagePlus size={22} />
            <span className="text-xs">Click or drop an image (landscape, 16:9 works best)</span>
          </div>
        )}
        {shown && !disabled && (
          <button
            type="button"
            className="absolute top-2 right-2 rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80"
            onClick={(e) => {
              e.stopPropagation();
              if (file) onFileChange(null);
              else onRemove?.();
              if (inputRef.current) inputRef.current.value = "";
            }}
            aria-label="Remove banner"
          >
            <X size={14} />
          </button>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground mt-1">Shown at the top of the challenge card in the app. Without one, the card uses a colour gradient.</p>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => pick(e.target.files?.[0])}
      />
    </div>
  );
}
