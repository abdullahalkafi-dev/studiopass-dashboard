"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, X } from "lucide-react";
import { resolveUrl } from "@/lib/utils";

interface ImageLightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  src?: string | null;
  title?: string;
}

const CONTROL = "grid h-10 w-10 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20";

/** Full-size picture over the page. The dialog marker keeps Escape from also closing a dialog underneath. */
function Lightbox({ onClose, src, title }: { onClose: () => void; src: string; title: string }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const originalLink = useRef<HTMLAnchorElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      // Two controls, so Tab just moves between them and never reaches the page behind
      if (e.key === "Tab") {
        e.preventDefault();
        (document.activeElement === closeButton.current ? originalLink : closeButton).current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, []);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} data-va-dialog="" className="fixed inset-0 z-[110] flex flex-col bg-black/85 p-3 sm:p-5" onClick={onClose}>
      <div className="flex shrink-0 items-center justify-between gap-3 pb-3 text-white" onClick={(e) => e.stopPropagation()}>
        <span className="min-w-0 truncate text-sm font-medium">{title}</span>
        <span className="flex shrink-0 gap-2">
          <a ref={originalLink} href={src} target="_blank" rel="noreferrer" className={CONTROL} aria-label="Open original image" title="Open original image">
            <ExternalLink size={18} />
          </a>
          <button ref={closeButton} type="button" onClick={onClose} className={CONTROL} aria-label="Close" title="Close">
            <X size={20} />
          </button>
        </span>
      </div>
      <div className="grid min-h-0 flex-1 place-items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={title} onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full rounded-lg object-contain" />
      </div>
    </div>,
    document.body,
  );
}

export function ImageLightboxModal({ isOpen, onClose, src, title = "Image preview" }: ImageLightboxModalProps) {
  const resolved = resolveUrl(src);
  if (!isOpen || !resolved) return null;
  return <Lightbox onClose={onClose} src={resolved} title={title} />;
}
