"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChannelPollForm } from "@/components/campaigns/channel-poll-form";
import { countryOf, idOf, type StationRef } from "@/components/campaigns/shared";
import { FeatureUnavailable } from "@/components/shared/feature-unavailable";
import { Field, RequiredNote } from "@/components/va/dialog";
import { SearchSelect } from "@/components/va/pickers";
import { useRole } from "@/contexts/role-context";
import { useGetStationsQuery } from "@/features/station/stationApi";
import { usePollAccess } from "@/hooks/use-poll-access";
import { useTimezone } from "@/hooks/use-timezone";
import { useAppSelector } from "@/store/hooks";

export default function CreateChannelPollPage() {
  const router = useRouter();
  const role = useRole();
  const { canCreateChannelPoll } = usePollAccess();
  const ownZone = useTimezone();
  const user = useAppSelector((s) => s.auth.user);
  const ownStation = role === "station_admin" ? idOf(user?.stationId) || idOf(user?.station) : "";
  const [picked, setPicked] = useState(useSearchParams().get("stationId") ?? "");
  const stationId = ownStation || picked;

  const { data, isLoading } = useGetStationsQuery({ category: "channel", limit: 100 }, { skip: !!ownStation });
  // The server refuses polls on channels of another type
  const channels = ((data?.data || []) as StationRef[]).filter((c) => !c.channelType || c.channelType === "polls");
  const country = countryOf(channels.find((c) => idOf(c) === stationId));

  if (!canCreateChannelPoll) {
    return (
      <FeatureUnavailable
        title="Channel polls are not available"
        message="Channel polls are only for channels that run polls. Radio and TV stations use the normal Polls page."
        backHref="/campaigns/polls"
        backLabel="Go to Polls"
      />
    );
  }

  const isTop = role === "super_admin" || role === "partner_admin";
  return (
    <div className="max-w-[900px]">
      <ChannelPollForm
        stationId={stationId}
        timezone={country?.timezone || ownZone}
        place={country?.name}
        cancelHref={isTop ? "/campaigns/polls?type=channel" : "/channels/polls"}
        onCreated={() => router.push(isTop ? "/campaigns/polls?type=channel" : "/channels/polls")}
        picker={
          ownStation
            ? undefined
            : (error) => (
                <>
                  <RequiredNote />
                  <Field label="Channel" required htmlFor="channel-poll-station" error={error}>
                    <SearchSelect id="channel-poll-station" value={picked} onChange={setPicked} loading={isLoading} options={channels.map((c) => ({ value: idOf(c), label: c.name ?? "", hint: countryOf(c)?.name }))} />
                  </Field>
                </>
              )
        }
      />
    </div>
  );
}
