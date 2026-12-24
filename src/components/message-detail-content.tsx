"use client";

import { useState } from "react";
import { ChatMessageMedia } from "@/components/shared/chat-message-media";
import { ImageLightboxModal } from "@/components/modals/image-lightbox-modal";
import { MessageStatus, realName, StatusReplyTag, type ChatMessage } from "@/components/messages/parts";
import { DetailRow } from "@/components/va/dialog";
import { Panel } from "@/components/va/pieces";
import { useGetMessageByIdQuery } from "@/features/message/messageApi";
import { useTimezone } from "@/hooks/use-timezone";
import { resolveUrl } from "@/lib/utils";
import { tableDate } from "@/utils/table-format";

export default function MessageDetailContent({ id }: { id: string }) {
  const timezone = useTimezone();
  const [viewer, setViewer] = useState<string | null>(null);
  const { data, isLoading, error } = useGetMessageByIdQuery(id);
  const msg: ChatMessage | undefined = data?.data;

  if (isLoading) return <p className="py-11 text-center text-[13px] text-muted-foreground">Loading message…</p>;
  if (error || !msg) {
    const status = (error as { status?: unknown } | undefined)?.status;
    const missing = !error || status === 404 || status === 400;
    return <p className="py-11 text-center text-[13px] text-muted-foreground">{missing ? "This message was not found. It may have been deleted." : status === 403 ? "You can't open this message." : "The message could not be loaded. Please try again."}</p>;
  }

  const fromStation = msg.senderType === "station";
  const hasMedia = !!(msg.imageUrl || msg.videoUrl || msg.audioUrl || msg.stickerUrl);
  return (
    <>
      <div className="grid items-start gap-[18px] lg:grid-cols-2">
        <Panel title="Message" action={<MessageStatus status={msg.status} />}>
          <div className="rounded-[10px] bg-[#e7ecf2] p-[15px] dark:bg-accent">
            <div className="w-fit max-w-full rounded-[10px] bg-card p-3 text-sm [overflow-wrap:anywhere]">
              {msg.deletedForEveryone ? (
                <p className="italic text-muted-foreground">This message was deleted.</p>
              ) : (
                <>
                  <StatusReplyTag msg={msg} />
                  <ChatMessageMedia msg={msg} onImageClick={setViewer} />
                  {msg.videoUrl && <video controls preload="metadata" src={resolveUrl(msg.videoUrl)} className="mt-2 max-h-80 max-w-full rounded-lg" />}
                  {!msg.content && !hasMedia && <p className="text-muted-foreground">This message has no text.</p>}
                </>
              )}
            </div>
          </div>
        </Panel>
        <Panel title="Details">
          <div className="-mt-3.5">
            <DetailRow label="Received">{tableDate(msg.createdAt, timezone)}</DetailRow>
            <DetailRow label="Phone">{msg.msisdn || "—"}</DetailRow>
            <DetailRow label="Operator">{msg.operator || "—"}</DetailRow>
            <DetailRow label="Station">{(typeof msg.stationId === "object" && msg.stationId?.name) || "—"}</DetailRow>
            <DetailRow label="Show">{msg.showName || "—"}</DetailRow>
            <DetailRow label="Sent by">{fromStation ? "Station" : "Listener"}</DetailRow>
            <DetailRow label="Name">{realName(msg.senderName) || "—"}</DetailRow>
            <DetailRow label="Status"><MessageStatus status={msg.status} /></DetailRow>
          </div>
        </Panel>
      </div>
      <ImageLightboxModal isOpen={!!viewer} onClose={() => setViewer(null)} src={viewer} title="Photo" />
    </>
  );
}
