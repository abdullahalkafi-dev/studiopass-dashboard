"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChannelPollsList } from "@/components/campaigns/channel-polls-list";
import { PageMessage, idOf } from "@/components/campaigns/shared";
import { StationPollsList } from "@/components/campaigns/station-polls-list";
import { ButtonTabs } from "@/components/va/pieces";
import { useRole } from "@/contexts/role-context";
import { usePollAccess } from "@/hooks/use-poll-access";
import { useAppSelector } from "@/store/hooks";

type Mode = "station" | "channel";

function Polls() {
  const role = useRole();
  const user = useAppSelector((s) => s.auth.user);
  const { showStationPolls, showChannelPolls } = usePollAccess();
  const [picked, setPicked] = useState<Mode>(useSearchParams().get("type") === "channel" ? "channel" : "station");

  // Radio and TV staff only have station polls, a channel admin only channel polls, super and partner admins both
  const mode: Mode = !showChannelPolls ? "station" : !showStationPolls ? "channel" : picked;
  const isStaff = role === "station_admin" || role === "media_station" || role === "presenter";
  const ownStation = isStaff ? idOf(user?.station || user?.stationId) || undefined : undefined;

  return (
    <>
      {showStationPolls && showChannelPolls && (
        <ButtonTabs label="Poll type" value={mode} onChange={setPicked} items={[{ id: "station", label: "Station polls" }, { id: "channel", label: "Channel polls" }]} />
      )}
      {mode === "station" ? <StationPollsList ownStation={ownStation} /> : <ChannelPollsList ownStation={ownStation} />}
    </>
  );
}

export default function PollsContent() {
  return (
    <Suspense fallback={<PageMessage>Loading polls…</PageMessage>}>
      <Polls />
    </Suspense>
  );
}
