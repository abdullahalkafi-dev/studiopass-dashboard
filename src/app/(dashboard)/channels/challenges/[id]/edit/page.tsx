"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Notice, PageMessage, apiMessage, countryOf, idOf, useStationZone, type StationRef } from "@/components/campaigns/shared";
import { ChallengeForm, toSchedule, type ChallengeValues } from "@/components/challenges/challenge-form";
import { endOf, startOf, type Challenge } from "@/components/challenges/challenge-info";
import { FeatureUnavailable } from "@/components/shared/feature-unavailable";
import { Field, TextInput } from "@/components/va/dialog";
import { useRole } from "@/contexts/role-context";
import { useGetChallengeByIdQuery, useRemoveChallengeCoverMutation, useUpdateChallengeMutation, useUploadChallengeCoverMutation } from "@/features/challenge/challengeApi";
import { useGetStationByIdQuery } from "@/features/station/stationApi";
import { toZonedInput } from "@/utils/table-format";

// The clock time is stored as typed; the date comes from the exact moment, read in the channel's zone
const wallClock = (moment: string | undefined, time: string | undefined, timezone: string) => {
  const shown = moment ? toZonedInput(new Date(moment), timezone) : "";
  return shown && time ? `${shown.slice(0, 10)}T${time}` : shown;
};

const toValues = (c: Challenge, timezone: string): ChallengeValues => ({
  title: c.title || "",
  type: c.type as ChallengeValues["type"],
  description: c.description || "",
  instructions: c.instructions || "",
  start: wallClock(startOf(c), c.startTime, timezone),
  end: wallClock(endOf(c), c.endTime, timezone),
  prizeTypeKey: c.prizeTypeKey || "mobile_money",
  prizeValue: c.prizeValue || "",
  numberOfWinners: c.numberOfWinners || 1,
  sponsorName: c.sponsorName || "",
  collectionInstructions: c.collectionInstructions || "",
  billingMode: c.billingMode === "credits" ? "credits" : "free",
  creditCost: c.creditCost || 0,
  questions: (c.questions || []).map((q) => ({ text: q.text || "", options: (q.options || []).map((o) => ({ label: o.label || "", isCorrect: !!o.isCorrect })), timeLimit: q.timeLimit })),
});

function EditForm({ challenge, station, timezone }: { challenge: Challenge; station?: StationRef; timezone: string }) {
  const router = useRouter();
  const id = idOf(challenge);
  const locked = challenge.status !== "draft" && challenge.status !== "scheduled";
  const [updateChallenge, { isLoading: isUpdating }] = useUpdateChallengeMutation();
  const [uploadCover, { isLoading: isUploading }] = useUploadChallengeCoverMutation();
  const [removeCover, { isLoading: isRemoving }] = useRemoveChallengeCoverMutation();
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerRemoved, setBannerRemoved] = useState(false);
  const [error, setError] = useState("");
  const [defaults] = useState(() => toValues(challenge, timezone));

  const save = async (values: ChallengeValues, prize: { prizeType?: string; prizeLabel: string }) => {
    setError("");
    const { title, description, instructions } = values;
    const { start: _start, end: _end, type: _type, ...rest } = values;
    try {
      // The server refuses questions and prizes on a challenge that has started, so a locked one sends its texts only
      await updateChallenge(locked ? { id, title, description, instructions } : { id, ...rest, ...toSchedule(values), ...prize }).unwrap();
      if (bannerFile) await uploadCover({ id, file: bannerFile }).unwrap();
      else if (bannerRemoved && challenge.coverImage) await removeCover(id).unwrap();
      toast.success("Challenge updated.");
      router.push("/channels/challenges");
    } catch (err) {
      setError(apiMessage(err, "The challenge could not be saved. Please try again."));
    }
  };

  return (
    <>
      {locked && (
        <div className="max-w-[900px]">
          <Notice>This challenge is {challenge.status}. You can only change its title, description, instructions and banner.</Notice>
        </div>
      )}
      <ChallengeForm
        defaults={defaults}
        locked={locked}
        fixedType
        channelField={() => (
          <Field label="Channel">
            <TextInput value={station?.name || "—"} disabled readOnly />
          </Field>
        )}
        timezone={timezone}
        currency={challenge.currency || countryOf(station)?.currency || "UGX"}
        banner={{ file: bannerFile, onFileChange: setBannerFile, existing: bannerRemoved ? null : challenge.coverImage, onRemove: () => setBannerRemoved(true) }}
        submitLabel="Save changes"
        saving={isUpdating || isUploading || isRemoving}
        error={error}
        onSave={save}
      />
    </>
  );
}

export default function EditChallengePage() {
  const id = useParams().id as string;
  const role = useRole();
  const zoneOf = useStationZone();
  const { data, isLoading } = useGetChallengeByIdQuery(id);
  const challenge: Challenge | undefined = data?.data;
  const stationId = idOf(challenge?.station);
  const { data: stationData, isLoading: stationLoading } = useGetStationByIdQuery(stationId, { skip: !stationId });
  const station: StationRef | undefined = stationData?.data;

  if (role !== "super_admin" && role !== "partner_admin") {
    return <FeatureUnavailable title="You can't edit challenges" message="Challenges are edited by super admins and partner admins." backHref={`/channels/challenges/${id}`} backLabel="Go to the challenge" />;
  }
  if (isLoading || stationLoading) return <PageMessage>Loading challenge…</PageMessage>;
  if (!challenge) return <PageMessage href="/channels/challenges" link="Go to Challenges">This challenge could not be found. It may have been deleted.</PageMessage>;
  return <EditForm key={id} challenge={challenge} station={station} timezone={countryOf(station)?.timezone || zoneOf(stationId)} />;
}
