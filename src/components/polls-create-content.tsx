"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChannelPollForm } from "@/components/campaigns/channel-poll-form";
import { countryOf, idOf, type StationRef } from "@/components/campaigns/shared";
import { StationChooser, stationKind } from "@/components/campaigns/station-chooser";
import { StationPollForm } from "@/components/campaigns/station-poll-form";
import { FeatureUnavailable } from "@/components/shared/feature-unavailable";
import { RequiredNote } from "@/components/va/dialog";
import { Panel } from "@/components/va/pieces";
import { useRole } from "@/contexts/role-context";
import { useGetStationByIdQuery } from "@/features/station/stationApi";
import { usePollAccess } from "@/hooks/use-poll-access";
import { useTimezone } from "@/hooks/use-timezone";
import { useAppSelector } from "@/store/hooks";

// Radio, TV and channels that run polls. Channels made before types existed have none and still count
const canRunPolls = (s: StationRef) => s.category !== "channel" || !s.channelType || s.channelType === "polls";

export default function PollsCreateContent() {
  const router = useRouter();
  const role = useRole();
  const access = usePollAccess();
  const ownZone = useTimezone();
  const ownStation = idOf(useAppSelector((s) => s.auth.user)?.stationId);
  const isStaff = role === "station_admin" || role === "media_station" || role === "presenter";
  const [picked, setPicked] = useState("");
  const stationId = isStaff ? ownStation : picked;

  const { currentData, isFetching, isError } = useGetStationByIdQuery(stationId, { skip: !stationId });
  const station: StationRef | undefined = stationId ? currentData?.data : undefined;
  const isChannel = station?.category === "channel" || station?.category === "channels";
  const timezone = countryOf(station)?.timezone || ownZone;

  if (!access.canCreateQuickPoll && !access.canCreateChannelPoll) {
    return (
      <FeatureUnavailable
        title="Polls are created by your station admin"
        message="You can view polls, but only the station admin creates them."
        backHref="/campaigns/polls"
        backLabel="Back to Polls"
      />
    );
  }

  return (
    <div className="max-w-[900px] space-y-4">
      <Panel title="Station" action={station && <span className="text-[13px] text-muted-foreground">{stationKind(station)}</span>}>
        {isStaff ? (
          <p className="text-sm font-medium">{station?.name || "Your station"}</p>
        ) : (
          <div className="space-y-[15px]">
            <RequiredNote />
            <StationChooser value={picked} onChange={setPicked} accept={canRunPolls} />
          </div>
        )}
      </Panel>

      {!station ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {isFetching ? "Loading station…" : isError ? "The station could not be loaded. Please try again." : "Choose a station to continue. Radio and TV get a question poll, channels get a vote with categories."}
        </p>
      ) : isChannel ? (
        <ChannelPollForm key={stationId} stationId={stationId} timezone={timezone} place={countryOf(station)?.name} cancelHref="/campaigns/polls" onCreated={() => router.push("/campaigns/polls?type=channel")} />
      ) : (
        <StationPollForm key={stationId} stationId={stationId} timezone={timezone} onCreated={() => router.push("/campaigns/polls?type=station")} />
      )}
    </div>
  );
}
