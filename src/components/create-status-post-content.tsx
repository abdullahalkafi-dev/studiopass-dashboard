"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, ImageIcon, Smile, Sparkles, Video } from "lucide-react";
import { toast } from "sonner";
import { ChoiceButtons, FormFooter, apiMessage, idOf, useStationZone } from "@/components/campaigns/shared";
import { StationChooser } from "@/components/campaigns/station-chooser";
import { EmojiGrid, MAX_VIDEO_SECONDS, MediaField, StickerGrid, TrimField, imageAspect, readAsDataUrl, readVideo } from "@/components/campaigns/status-media-fields";
import { FeatureUnavailable } from "@/components/shared/feature-unavailable";
import { ImageCropModal } from "@/components/shared/image-crop-modal";
import { DialogConfirm, Field, RequiredNote, TextArea } from "@/components/va/dialog";
import { Panel } from "@/components/va/pieces";
import { useRole } from "@/contexts/role-context";
import { useCreateStatusMutation, useUploadStatusMediaMutation, useUploadStatusVideoMutation } from "@/features/status/statusApi";
import { useAppSelector } from "@/store/hooks";
import { tableDate } from "@/utils/table-format";

type Kind = "text" | "image" | "video" | "sticker";
const KINDS: { value: Kind; label: string; icon: React.ReactNode }[] = [
  { value: "text", label: "Text", icon: <FileText size={16} /> },
  { value: "image", label: "Image", icon: <ImageIcon size={16} /> },
  { value: "video", label: "Video", icon: <Video size={16} /> },
  { value: "sticker", label: "Sticker", icon: <Sparkles size={16} /> },
];
const DURATIONS = [{ value: 24, label: "24 hours" }, { value: 48, label: "48 hours" }, { value: 72, label: "72 hours" }, { value: 168, label: "7 days" }];
const HOUR_MS = 3_600_000;
const MB = 1024 * 1024;
const IMAGE_TYPES = "image/png,image/jpeg,image/webp";

interface Picture {
  file: File;
  url: string;
}
interface Crop {
  src: string;
  file: File;
  aspect: number;
  target: "image" | "cover";
}

export default function CreateStatusPostContent() {
  const router = useRouter();
  const role = useRole();
  const ownStation = idOf(useAppSelector((s) => s.auth.user)?.stationId);
  const isStationAdmin = role === "station_admin";
  const zoneOf = useStationZone();

  const [picked, setPicked] = useState("");
  const [kind, setKind] = useState<Kind>("text");
  const [content, setContent] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [duration, setDuration] = useState(DURATIONS[0].value);
  const [chosenAt, setChosenAt] = useState(() => Date.now());
  const [sticker, setSticker] = useState<string | null>(null);
  const [image, setImage] = useState<Picture | null>(null);
  const [video, setVideo] = useState<(Picture & { duration: number }) | null>(null);
  const [cover, setCover] = useState<Picture | null>(null);
  const [trimStart, setTrimStart] = useState(0);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [step, setStep] = useState("");
  const [error, setError] = useState("");
  const [tried, setTried] = useState(false);

  const [createStatus] = useCreateStatusMutation();
  const [uploadMedia] = useUploadStatusMediaMutation();
  const [uploadVideo] = useUploadStatusVideoMutation();

  const stationId = isStationAdmin ? ownStation : picked;
  const timezone = zoneOf(stationId);

  const clearVideo = () => {
    setVideo(null);
    setCover(null);
    setTrimStart(0);
  };

  const chooseKind = (next: Kind) => {
    setKind(next);
    if (next !== "image") setImage(null);
    if (next !== "video") clearVideo();
    if (next !== "sticker") setSticker(null);
  };

  const openCrop = async (file: File, target: Crop["target"]) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file.");
      return;
    }
    if (target === "image" && file.size > 20 * MB) {
      toast.error("The image must be smaller than 20 MB.");
      return;
    }
    const src = await readAsDataUrl(file);
    setCrop({ src, file, target, aspect: await imageAspect(src) });
  };

  const pickVideo = async (file: File) => {
    if (!file.type.startsWith("video/") && !file.name.toLowerCase().endsWith(".m4v")) {
      toast.error("Choose a video file: MP4, MOV, M4V or WebM.");
      return;
    }
    if (file.size > 150 * MB) {
      toast.error("The video must be 150 MB or smaller.");
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const { duration: seconds, frame } = await readVideo(url);
      setVideo({ file, url, duration: seconds });
      setTrimStart(0);
      setCover(frame && { file: frame, url: URL.createObjectURL(frame) });
    } catch {
      URL.revokeObjectURL(url);
      toast.error("This video could not be read. Please choose another file.");
    }
  };

  const missing = {
    station: stationId ? "" : "Choose a station.",
    content: content.trim() ? "" : "Enter the post text.",
    media: kind === "image" && !image ? "Choose an image." : kind === "video" && !video ? "Choose a video." : kind === "sticker" && !sticker ? "Choose a sticker." : "",
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setError("");
    if (missing.station || missing.content || missing.media) return;
    try {
      let media: string | undefined;
      let thumbnail: string | undefined;
      if (image) {
        setStep("Uploading image…");
        media = (await uploadMedia(image.file).unwrap()).data?.media;
      } else if (video) {
        setStep("Uploading and compressing video…");
        media = (await uploadVideo({ file: video.file, trimStartSec: trimStart }).unwrap()).data?.video;
        if (cover) {
          setStep("Uploading cover…");
          thumbnail = (await uploadMedia(cover.file).unwrap()).data?.media;
        }
      }
      setStep("Publishing…");
      await createStatus({
        content: content.trim(),
        media,
        mediaType: kind === "text" ? undefined : kind,
        thumbnail,
        stickerUrl: sticker ?? undefined,
        expiresAt: new Date(Date.now() + duration * HOUR_MS).toISOString(),
        stationId,
      }).unwrap();
      toast.success("Status post published.");
      router.push("/campaigns/status-posts");
    } catch (err) {
      setError(apiMessage(err, "The post could not be published. Please try again."));
      setStep("");
    }
  };

  if (!isStationAdmin && role !== "super_admin" && role !== "partner_admin") {
    return <FeatureUnavailable title="You can't create status posts" message="Status posts are created by station, partner and super admins." />;
  }

  return (
    <>
      <form onSubmit={submit} noValidate className="max-w-[900px] space-y-4">
        <Panel title="Post">
          <div className="space-y-[15px]">
            <RequiredNote />
            {!isStationAdmin && <StationChooser value={picked} onChange={setPicked} accept={(s) => s.category !== "channel"} error={tried ? missing.station : undefined} />}
            <Field label="Post type" required htmlFor="status-kind">
              <ChoiceButtons label="Post type" options={KINDS} value={kind} onChange={chooseKind} />
            </Field>

            {kind === "image" && (
              <MediaField
                label="Image"
                action="Choose an image"
                hint="PNG, JPG or WebP up to 20 MB. 1080 × 1920 px (portrait) fills the screen."
                accept={IMAGE_TYPES}
                onPick={(f) => openCrop(f, "image")}
                onRemove={() => setImage(null)}
                // eslint-disable-next-line @next/next/no-img-element
                preview={image && <img src={image.url} alt="Post preview" className="max-h-64 min-w-0 rounded-lg border border-border" />}
              />
            )}

            {kind === "video" && (
              <MediaField
                label="Video"
                action="Choose a video"
                hint={`MP4, MOV, M4V or WebM up to 150 MB. Portrait works best. Posts keep up to ${MAX_VIDEO_SECONDS} seconds.`}
                accept="video/mp4,video/quicktime,video/webm,video/x-m4v,.m4v"
                onPick={pickVideo}
                onRemove={clearVideo}
                preview={video && <video src={video.url} controls playsInline className="max-h-64 min-w-0 rounded-lg border border-border bg-black" />}
              />
            )}
            {video && video.duration > MAX_VIDEO_SECONDS && <TrimField start={trimStart} duration={video.duration} onChange={setTrimStart} />}
            {video && (
              <Field label="Video cover" htmlFor="status-cover" hint="Taken from the first second of the video. You can use your own picture instead.">
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {cover && <img src={cover.url} alt="Video cover" className="h-24 w-16 rounded-lg border border-border object-cover" />}
                  <span className="relative inline-flex h-[39px] items-center rounded-lg border border-border px-3.5 text-sm focus-within:border-ring hover:bg-tint">
                    Choose picture
                    <input
                      id="status-cover"
                      type="file"
                      accept={IMAGE_TYPES}
                      className="absolute inset-0 cursor-pointer opacity-0"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) void openCrop(file, "cover");
                      }}
                    />
                  </span>
                </div>
              </Field>
            )}

            {kind === "sticker" && <StickerGrid value={sticker} onChange={setSticker} />}
            {tried && missing.media && <p role="alert" className="text-xs text-danger-ink">{missing.media}</p>}

            <Field label={kind === "text" ? "Text" : "Caption"} required htmlFor="status-content" error={tried ? missing.content : undefined}>
              <TextArea id="status-content" value={content} maxLength={2000} aria-invalid={tried && !!missing.content} placeholder="What do you want listeners to know?" onChange={(e) => setContent(e.target.value)} />
            </Field>
            <button type="button" aria-expanded={emojiOpen} onClick={() => setEmojiOpen((v) => !v)} className="inline-flex h-[33px] items-center gap-2 rounded-lg border border-border px-3 text-[13px] hover:bg-tint">
              <Smile size={16} />
              {emojiOpen ? "Hide emoji" : "Add emoji"}
            </button>
            {emojiOpen && <EmojiGrid onPick={(e) => setContent((c) => c + e)} />}
          </div>
        </Panel>

        <Panel title="Duration">
          <Field label="Show the post for" required htmlFor="status-duration" hint={`If you publish now it expires about ${tableDate(new Date(chosenAt + duration * HOUR_MS), timezone)} (${timezone}).`}>
            <ChoiceButtons label="Show the post for" options={DURATIONS} value={duration} onChange={(v) => { setDuration(v); setChosenAt(Date.now()); }} />
          </Field>
          <p className="mt-3 text-xs text-muted-foreground">A post can&apos;t be edited after it is published. You can delete it at any time.</p>
        </Panel>

        <FormFooter cancelHref="/campaigns/status-posts" error={error}>
          <DialogConfirm type="submit" loading={!!step}>{step || "Publish post"}</DialogConfirm>
        </FormFooter>
      </form>

      <ImageCropModal
        isOpen={!!crop}
        imageSrc={crop?.src ?? null}
        file={crop?.file ?? null}
        aspect={crop?.aspect ?? 1}
        preserveOriginal
        cropShape="rect"
        title={crop?.target === "cover" ? "Crop video cover" : "Crop image"}
        recommendedHint="Portrait and landscape pictures both work."
        onCropComplete={(file, url) => {
          (crop?.target === "cover" ? setCover : setImage)({ file, url });
          setCrop(null);
        }}
        onCancel={() => setCrop(null)}
      />
    </>
  );
}
