"use client";

import type { ReactNode } from "react";
import { Upload } from "lucide-react";
import { Field } from "@/components/va/dialog";
import { IconAction } from "@/components/va/pieces";
import { cn } from "@/lib/utils";

export const MAX_VIDEO_SECONDS = 45;

/** Sticker pack that ships with the dashboard and the app */
const STICKERS = ["Heart", "Fire", "Mic", "Radio", "Clap", "Laugh", "Wow", "Thumbs up", "Star", "Music", "Prayer", "Hello"].map((name) => ({
  name,
  url: `/stickers/${name.toLowerCase().replace(" ", "")}.svg`,
}));

const EMOJI = [
  "😀", "😂", "🥰", "😍", "😎", "🤔", "😢", "😡", "👍", "👏", "🙏", "💪",
  "🔥", "❤️", "💔", "✨", "🎉", "🎵", "🎤", "📻", "📺", "⭐", "💯", "✅",
  "😭", "🤗", "😴", "🤯", "🥳", "😇", "🤝", "🙌", "🎶", "📢",
];

export function EmojiGrid({ onPick }: { onPick: (emoji: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-lg border border-border p-2">
      {EMOJI.map((e) => (
        <button key={e} type="button" aria-label={`Add ${e}`} onClick={() => onPick(e)} className="grid h-9 w-9 place-items-center rounded-lg text-xl leading-none hover:bg-tint">{e}</button>
      ))}
    </div>
  );
}

export function StickerGrid({ value, onChange }: { value: string | null; onChange: (url: string | null) => void }) {
  return (
    <Field label="Sticker" required htmlFor="status-stickers">
      <div id="status-stickers" role="group" aria-label="Stickers" className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12">
        {STICKERS.map((s) => (
          <button
            key={s.url}
            type="button"
            aria-pressed={value === s.url}
            title={s.name}
            onClick={() => onChange(value === s.url ? null : s.url)}
            className={cn("aspect-square rounded-lg border p-2", value === s.url ? "border-ring bg-tint ring-2 ring-ring/40" : "border-border hover:bg-tint")}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.url} alt={s.name} className="h-full w-full object-contain" />
          </button>
        ))}
      </div>
    </Field>
  );
}

/** Drop zone sized file button. Shows `preview` with a remove button once a file is chosen. */
export function MediaField({ label, hint, action, accept, preview, onPick, onRemove }: { label: string; hint: string; action: string; accept: string; preview?: ReactNode; onPick: (file: File) => void; onRemove: () => void }) {
  const id = `media-${label.toLowerCase()}`;
  return (
    <Field label={label} required htmlFor={id} hint={hint}>
      {preview ? (
        <div className="flex items-start gap-2">
          {preview}
          <IconAction kind="delete" label={`Remove ${label.toLowerCase()}`} onClick={onRemove} />
        </div>
      ) : (
        <span className="relative flex min-h-[130px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border p-6 text-center focus-within:border-ring hover:bg-tint">
          <Upload size={24} className="text-muted-foreground" />
          {action}
          <input
            id={id}
            type="file"
            accept={accept}
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) onPick(file);
            }}
          />
        </span>
      )}
    </Field>
  );
}

/** Chooses which 45 seconds of a longer video are kept. */
export function TrimField({ start, duration, onChange }: { start: number; duration: number; onChange: (seconds: number) => void }) {
  const end = Math.min(duration, start + MAX_VIDEO_SECONDS);
  return (
    <Field label={`Part to keep (${MAX_VIDEO_SECONDS} seconds)`} hint={`From ${Math.round(start)}s to ${Math.round(end)}s of ${Math.round(duration)}s. The server cuts and compresses the video.`}>
      <input type="range" min={0} max={Math.max(0, Math.floor(duration - MAX_VIDEO_SECONDS))} step={0.5} value={start} onChange={(e) => onChange(Number(e.target.value))} className="h-[33px] w-full cursor-pointer accent-link" />
    </Field>
  );
}

/** Width divided by height, so the crop starts with the picture's own shape */
export function imageAspect(src: string): Promise<number> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1);
    img.onerror = () => resolve(1);
    img.src = src;
  });
}

export function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** Length in seconds and, when the browser can draw it, a picture from the first second. */
export function readVideo(url: string): Promise<{ duration: number; frame: File | null }> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;
    video.onerror = () => reject(new Error("unreadable video"));
    video.onloadedmetadata = () => {
      const { duration } = video;
      if (!Number.isFinite(duration) || duration <= 0) {
        reject(new Error("unknown length"));
        return;
      }
      const noFrame = setTimeout(() => resolve({ duration, frame: null }), 5000);
      video.onseeked = () => {
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth || 1080;
        canvas.height = video.videoHeight || 1920;
        canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            clearTimeout(noFrame);
            resolve({ duration, frame: blob && new File([blob], "video_thumb.webp", { type: "image/webp" }) });
          },
          "image/webp",
          0.85,
        );
      };
      video.currentTime = Math.min(1, Math.max(0.1, duration / 2));
    };
    video.src = url;
  });
}
