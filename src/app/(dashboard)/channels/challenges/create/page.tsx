"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { apiMessage, countryOf, idOf, useStationZone, type StationRef } from "@/components/campaigns/shared";
import { ChallengeForm, EMPTY_CHALLENGE, toSchedule, type ChallengeValues } from "@/components/challenges/challenge-form";
import { FeatureUnavailable } from "@/components/shared/feature-unavailable";
import { Field } from "@/components/va/dialog";
import { SearchSelect } from "@/components/va/pickers";
import { useRole } from "@/contexts/role-context";
import { useCreateChallengeMutation, useUploadChallengeCoverMutation } from "@/features/challenge/challengeApi";
import { useGetStationsQuery } from "@/features/station/stationApi";

export default function CreateChallengePage() {
  const router = useRouter();
  const role = useRole();
  const [stationId, setStationId] = useState(useSearchParams().get("stationId") ?? "");
  const { data, isLoading } = useGetStationsQuery({ category: "channel", channelType: "challenges", limit: 100 });
  const channels: StationRef[] = data?.data || [];
  const channel = channels.find((c) => idOf(c) === stationId);
  const zoneOf = useStationZone();
  const currency = countryOf(channel)?.currency || "UGX";

  const [createChallenge, { isLoading: isCreating }] = useCreateChallengeMutation();
  const [uploadCover, { isLoading: isUploading }] = useUploadChallengeCoverMutation();
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [error, setError] = useState("");

  const save = async (values: ChallengeValues, prize: { prizeType?: string; prizeLabel: string }) => {
    setError("");
    const { start: _start, end: _end, ...rest } = values;
    try {
      const created = await createChallenge({ station: stationId, ...rest, ...toSchedule(values), ...prize, currency }).unwrap();
      const id = idOf(created?.data);
      let bannerFailed = "";
      if (bannerFile && id) {
        try {
          await uploadCover({ id, file: bannerFile }).unwrap();
        } catch (err) {
          bannerFailed = apiMessage(err, "The banner could not be uploaded.");
        }
      }
      if (bannerFailed) toast.warning(`Challenge created without its banner. ${bannerFailed} Add it from Edit.`);
      else toast.success("Challenge created.");
      router.push("/channels/challenges");
    } catch (err) {
      setError(apiMessage(err, "The challenge could not be created. Please try again."));
    }
  };

  if (role !== "super_admin" && role !== "partner_admin") {
    return <FeatureUnavailable title="You can't create challenges" message="Challenges are created by super admins and partner admins." backHref="/channels/challenges" backLabel="Go to Challenges" />;
  }

  return (
    <ChallengeForm
      defaults={EMPTY_CHALLENGE}
      channelMissing={!stationId}
      channelField={(tried) => (
        <Field label="Channel" required htmlFor="challenge-channel" hint={!isLoading && !channels.length ? "No channel is set up for challenges yet." : undefined} error={tried && !stationId ? "Choose a channel." : undefined}>
          <SearchSelect id="challenge-channel" value={stationId} onChange={setStationId} loading={isLoading} options={channels.map((c) => ({ value: idOf(c), label: c.name ?? "", hint: countryOf(c)?.name }))} />
        </Field>
      )}
      timezone={countryOf(channel)?.timezone || zoneOf(stationId)}
      currency={currency}
      banner={{ file: bannerFile, onFileChange: setBannerFile }}
      submitLabel="Create challenge"
      saving={isCreating || isUploading}
      error={error}
      onSave={save}
    />
  );
}
