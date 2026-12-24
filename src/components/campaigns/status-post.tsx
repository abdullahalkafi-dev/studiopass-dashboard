"use client";

import { DetailRow } from "@/components/va/dialog";
import { Panel } from "@/components/va/pieces";
import { useGetStatusByIdQuery, type StatusPost, type StatusReportReason } from "@/features/status/statusApi";
import { useTimezone } from "@/hooks/use-timezone";
import { resolveUrl } from "@/lib/utils";
import { count, tableDate } from "@/utils/table-format";
import { PageMessage, StatusCell, useStationZone } from "./shared";

export const POST_STATES = [["active", "Active"], ["expired", "Expired"]] as const;
export const POST_TYPES = [["text", "Text"], ["image", "Image"], ["video", "Video"], ["sticker", "Sticker"], ["auto", "Weekly top fans"]] as const;

export const postState = (p: StatusPost) => (p.expiresAt && new Date(p.expiresAt) <= new Date() ? "expired" : "active");

export function postType(p: StatusPost): (typeof POST_TYPES)[number][0] {
  if (p.type === "auto_weekly_top_fans") return "auto";
  if (p.mediaType) return p.mediaType;
  if (p.media) return p.media.toLowerCase().includes(".mp4") ? "video" : "image";
  return "text";
}
export const postTypeLabel = (p: StatusPost) => POST_TYPES.find(([id]) => id === postType(p))?.[1];

export function matchesPost(p: StatusPost, f: { search: string; status: string; type: string }): boolean {
  const q = f.search.toLowerCase();
  if (q && !p.content?.toLowerCase().includes(q) && !p.station?.name?.toLowerCase().includes(q)) return false;
  return (!f.status || postState(p) === f.status) && (!f.type || postType(p) === f.type);
}

const REPORT_REASON: Record<StatusReportReason, string> = {
  spam: "Spam",
  offensive: "Offensive",
  sexual_or_violent: "Sexual or violent",
  misleading: "Misleading",
  other: "Other",
};

function ReportsPanel({ post, timezone }: { post: StatusPost; timezone: string }) {
  if (post.reportCount === undefined) return null;
  return (
    <Panel title="Reports">
      <div className="-mt-3.5">
        <DetailRow label="Listeners who reported this post">{count(post.reportCount)}</DetailRow>
        {post.reportReasons?.map((r) => (
          <DetailRow key={r.reason} label={REPORT_REASON[r.reason] ?? r.reason}>{count(r.count)}</DetailRow>
        ))}
      </div>
      {!!post.reportNotes?.length && (
        <>
          <h3 className="mb-1 mt-4 text-sm font-semibold">Notes from listeners</h3>
          <ul>
            {post.reportNotes.map((n) => (
              <li key={`${n.reportedAt}-${n.note}`} className="border-b border-border py-3 text-sm last:border-0">
                <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{n.note}</p>
                <p className="mt-1 text-xs text-muted-foreground">{REPORT_REASON[n.reason] ?? n.reason} · {tableDate(n.reportedAt, timezone)}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

function PostMedia({ post }: { post: StatusPost }) {
  const isVideo = post.mediaType === "video" || post.media?.toLowerCase().includes(".mp4");
  if (post.media && isVideo) {
    return <video src={resolveUrl(post.media)} poster={resolveUrl(post.thumbnail)} controls playsInline className="max-h-[420px] max-w-full rounded-lg border border-border bg-black" />;
  }
  const src = post.media || post.stickerUrl;
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={resolveUrl(src)} alt="Post media" className="max-h-[420px] max-w-full rounded-lg border border-border object-contain" />;
}

/** One status post with its numbers. Used by Status Posts and Status Performance. */
export function StatusPostDetails({ id, backHref, backLabel }: { id: string; backHref: string; backLabel: string }) {
  const own = useTimezone();
  const zoneOf = useStationZone();
  const { data, isLoading } = useGetStatusByIdQuery(id);
  const post: StatusPost | undefined = data?.data;

  if (isLoading) return <PageMessage>Loading post…</PageMessage>;
  if (!post) return <PageMessage href={backHref} link={backLabel}>This post could not be found. It may have been deleted.</PageMessage>;

  const timezone = zoneOf(post.station) || own;
  const hasMedia = !!(post.media || post.stickerUrl);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="grid min-w-0 gap-4">
        <Panel title="Post" action={<StatusCell status={postState(post)} />}>
          <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{post.content}</p>
          {hasMedia && <div className="mt-4"><PostMedia post={post} /></div>}
        </Panel>
        <ReportsPanel post={post} timezone={timezone} />
      </div>
      <Panel title="Details">
        <div className="-mt-3.5">
          <DetailRow label="Views">{count(post.viewCount ?? 0)}</DetailRow>
          <DetailRow label="Likes">{count(post.likeCount ?? 0)}</DetailRow>
          <DetailRow label="Station">{post.station?.name || "—"}</DetailRow>
          <DetailRow label="Type">{postTypeLabel(post)}</DetailRow>
          <DetailRow label="Created">{tableDate(post.createdAt, timezone)}</DetailRow>
          <DetailRow label="Expires">{tableDate(post.expiresAt, timezone)}</DetailRow>
          <DetailRow label="Time zone">{timezone}</DetailRow>
        </div>
      </Panel>
    </div>
  );
}
