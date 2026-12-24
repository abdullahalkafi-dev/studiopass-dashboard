"use client";

import { ChannelPollsList } from "@/components/campaigns/channel-polls-list";
import { idOf } from "@/components/campaigns/shared";
import { FeatureUnavailable } from "@/components/shared/feature-unavailable";
import { useRole } from "@/contexts/role-context";
import { usePollAccess } from "@/hooks/use-poll-access";
import { useAppSelector } from "@/store/hooks";

export default function ChannelPollsPage() {
  const role = useRole();
  const user = useAppSelector((s) => s.auth.user);
  const { showChannelPolls } = usePollAccess();

  if (!showChannelPolls) {
    return (
      <FeatureUnavailable
        title="Channel polls are not available"
        message="Channel polls are only for channels that run polls. Radio and TV stations use the normal Polls page."
        backHref="/campaigns/polls"
        backLabel="Go to Polls"
      />
    );
  }
  const isStaff = role === "station_admin" || role === "media_station" || role === "presenter";
  return <ChannelPollsList ownStation={isStaff ? idOf(user?.station || user?.stationId) || undefined : undefined} />;
}
