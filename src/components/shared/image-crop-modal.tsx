"use client";

import { useState } from "react";
import Cropper, { Area } from "react-easy-crop";
import { RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { toast } from "sonner";
import { DialogCancel, DialogConfirm, VaDialog } from "@/components/va/dialog";

interface ImageCropModalProps {
  isOpen: boolean;
  imageSrc: string | null;
  file: File | null;
  aspect?: number;
  cropShape?: "rect" | "round";
  title?: string;
  recommendedHint?: string;
  /**
   * When true and the user did not actually crop or rotate (full image selected),
   * the original file is returned untouched instead of being re-encoded.
   * Default false so logo/avatar/cover crops behave exactly as before.
   */
  preserveOriginal?: boolean;
  onCropComplete: (croppedFile: File, previewUrl: string) => void;
  onCancel: () => void;
}

const createImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", (error) => reject(error));
    image.setAttribute("crossOrigin", "anonymous");
    image.src = url;
  });

async function getCroppedImg(
  imageSrc: string,
  pixelCrop: Area,
  originalFile: File | null,
  rotation = 0,
  preserveOriginal = false
): Promise<{ file: File; url: string }> {
  const image = await createImage(imageSrc);

  // Full image selected, no rotation: keep the original bytes (no extra lossy re-encode).
  if (
    preserveOriginal &&
    originalFile &&
    rotation === 0 &&
    pixelCrop.x <= 1 &&
    pixelCrop.y <= 1 &&
    pixelCrop.width >= image.naturalWidth - 2 &&
    pixelCrop.height >= image.naturalHeight - 2
  ) {
    return { file: originalFile, url: URL.createObjectURL(originalFile) };
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Unable to create canvas context");
  }

  // Handle rotation & high-DPI
  const rotRad = (rotation * Math.PI) / 180;

  // Calculate bounding box of rotated image
  const bBoxWidth =
    Math.abs(Math.cos(rotRad) * image.width) + Math.abs(Math.sin(rotRad) * image.height);
  const bBoxHeight =
    Math.abs(Math.sin(rotRad) * image.width) + Math.abs(Math.cos(rotRad) * image.height);

  // Set canvas size to the cropped area dimensions
  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;

  // Translate and draw
  ctx.translate(-pixelCrop.x, -pixelCrop.y);

  if (rotation !== 0) {
    ctx.translate(bBoxWidth / 2, bBoxHeight / 2);
    ctx.rotate(rotRad);
    ctx.translate(-image.width / 2, -image.height / 2);
  }

  ctx.drawImage(image, 0, 0);

  const isPng = originalFile?.type === "image/png" || originalFile?.name?.toLowerCase().endsWith(".png");
  const mimeType = isPng ? "image/png" : "image/webp";
  const quality = isPng ? undefined : 0.92;

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Canvas is empty"));
          return;
        }
        const extension = isPng ? ".png" : ".webp";
        const baseName = originalFile
          ? originalFile.name.replace(/\.[^/.]+$/, "")
          : "cropped-image";
        const croppedFile = new File([blob], `${baseName}${extension}`, { type: mimeType });
        const url = URL.createObjectURL(blob);
        resolve({ file: croppedFile, url });
      },
      mimeType,
      quality
    );
  });
}

export function ImageCropModal(props: ImageCropModalProps) {
  if (!props.isOpen || !props.imageSrc) return null;
  // A new picture starts with a fresh crop, zoom and rotation
  return <CropDialog key={props.imageSrc} {...props} imageSrc={props.imageSrc} />;
}

function CropDialog({
  imageSrc,
  file,
  aspect = 1,
  cropShape = "rect",
  title = "Crop picture",
  recommendedHint,
  preserveOriginal = false,
  onCropComplete,
  onCancel,
}: ImageCropModalProps & { imageSrc: string }) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [area, setArea] = useState<Area | null>(null);
  const [working, setWorking] = useState(false);

  const confirm = async () => {
    if (!area) return;
    try {
      setWorking(true);
      const result = await getCroppedImg(imageSrc, area, file, rotation, preserveOriginal);
      onCropComplete(result.file, result.url);
    } catch {
      toast.error("The picture could not be cropped. Try another one.");
    } finally {
      setWorking(false);
    }
  };

  return (
    <VaDialog
      title={title}
      onClose={onCancel}
      note={recommendedHint}
      footer={
        <>
          <DialogCancel onClick={onCancel}>Cancel</DialogCancel>
          <DialogConfirm onClick={confirm} loading={working} disabled={!area}>Use picture</DialogConfirm>
        </>
      }
    >
      <div className="relative h-72 w-full overflow-hidden rounded-lg bg-[#17191c] sm:h-80">
        <Cropper
          image={imageSrc}
          crop={crop}
          zoom={zoom}
          rotation={rotation}
          aspect={aspect}
          cropShape={cropShape}
          showGrid
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onRotationChange={setRotation}
          onCropComplete={(_area, pixels) => setArea(pixels)}
        />
      </div>
      <div className="flex items-center gap-3 text-muted-foreground">
        <ZoomOut size={18} className="shrink-0" aria-hidden="true" />
        <input
          type="range"
          min={1}
          max={3}
          step={0.05}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          aria-label="Zoom"
          className="h-6 w-full cursor-pointer accent-[var(--filter)]"
        />
        <ZoomIn size={18} className="shrink-0" aria-hidden="true" />
        <span className="w-11 shrink-0 text-right text-[13px] tabular-nums">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          onClick={() => setRotation((r) => (r + 90) % 360)}
          aria-label="Rotate 90 degrees"
          title="Rotate 90 degrees"
          className="grid h-[39px] w-[39px] shrink-0 place-items-center rounded-lg border border-border text-foreground hover:bg-tint"
        >
          <RotateCw size={18} />
        </button>
      </div>
      <p className="text-xs text-muted-foreground">Drag the picture to move it. Scroll or use the slider to zoom.</p>
    </VaDialog>
  );
}
