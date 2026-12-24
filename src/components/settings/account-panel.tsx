"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, RequiredNote, TextArea, TextInput } from "@/components/va/dialog";
import { useRole } from "@/contexts/role-context";
import { updateUser } from "@/features/auth/authSlice";
import {
  useGetStationByIdQuery,
  useUpdateStationMutation,
  useUploadStationCoverImageMutation,
  useUploadStationLogoMutation,
} from "@/features/station/stationApi";
import { useGetMyProfileQuery, useUpdateMyProfileMutation } from "@/features/user/userApi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { FIELD, FormError, INPUT, SaveButton, serverMessage } from "./controls";
import { PhotoTile, type PickedPhoto } from "./photo-tile";

interface Person {
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
  avatar?: string | null;
}
interface Station {
  _id?: string;
  id?: string;
  name?: string;
  description?: string;
  logo?: string | null;
  coverImage?: string | null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The signed-in person's own details. Station admins also edit their station here. */
export function AccountPanel() {
  const role = useRole();
  const user = useAppSelector((s) => s.auth.user);
  const rawStation = user?.stationId as unknown;
  const stationId = role === "station_admin" ? (typeof rawStation === "object" && rawStation ? String((rawStation as Station)._id ?? (rawStation as Station).id ?? "") : String(rawStation ?? "")) : "";

  const profile = useGetMyProfileQuery();
  const station = useGetStationByIdQuery(stationId, { skip: !stationId });

  if (profile.isLoading || station.isLoading) return <p className="py-10 text-sm text-muted-foreground">Loading your account…</p>;

  const person = (profile.data?.data ?? user ?? {}) as Person;
  return (
    <AccountForm
      key={station.data ? "with-station" : "person"}
      person={person}
      stationId={stationId}
      station={(station.data?.data ?? null) as Station | null}
      onRetryStation={station.refetch}
      onSaved={() => void profile.refetch()}
    />
  );
}

function AccountForm({ person, stationId, station, onRetryStation, onSaved }: { person: Person; stationId: string; station: Station | null; onRetryStation: () => void; onSaved: () => void }) {
  const dispatch = useAppDispatch();
  const [fullName, setFullName] = useState(person.fullName ?? "");
  const [email, setEmail] = useState(person.email ?? "");
  const [phone, setPhone] = useState(person.phone ?? "");
  const [stationName, setStationName] = useState(station?.name ?? "");
  const [description, setDescription] = useState(station?.description ?? "");
  const [avatar, setAvatar] = useState<PickedPhoto | null>(null);
  const [logo, setLogo] = useState<PickedPhoto | null>(null);
  const [cover, setCover] = useState<PickedPhoto | null>(null);
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);

  const [updateProfile] = useUpdateMyProfileMutation();
  const [updateStation] = useUpdateStationMutation();
  const [uploadLogo] = useUploadStationLogoMutation();
  const [uploadCover] = useUploadStationCoverImageMutation();

  const nameError = fullName.trim() ? "" : "Enter your name.";
  const emailError = !email.trim() || EMAIL.test(email.trim()) ? "" : "Enter a valid email address.";
  const stationError = !station || stationName.trim() ? "" : "Enter the station name.";

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    setFailure("");
    if (nameError || emailError || stationError) return;
    setSaving(true);
    let step = "Your account details could not be saved.";
    try {
      const details = { fullName: fullName.trim(), email: email.trim(), phone: phone.trim() };
      let body: FormData | typeof details = details;
      if (avatar?.file) {
        body = new FormData();
        for (const [key, value] of Object.entries(details)) body.append(key, value);
        body.append("avatar", avatar.file);
      }
      const saved = await updateProfile(body).unwrap();
      const savedAvatar: string | undefined = saved?.data?.avatar || undefined;
      dispatch(updateUser({ ...details, ...(savedAvatar && { avatar: savedAvatar }) }));
      setAvatar((p) => p && { ...p, file: null });

      if (station) {
        step = "Your account was saved, but the station details were not.";
        await updateStation({ id: stationId, name: stationName.trim(), description }).unwrap();
        if (logo?.file) {
          step = "Your details were saved, but the station logo was not.";
          await uploadLogo({ id: stationId, file: logo.file }).unwrap();
          setLogo((p) => p && { ...p, file: null });
        }
        if (cover?.file) {
          step = "Your details were saved, but the cover photo was not.";
          await uploadCover({ id: stationId, file: cover.file }).unwrap();
          setCover((p) => p && { ...p, file: null });
        }
      }
      toast.success("Account settings saved.");
    } catch (err) {
      setFailure(`${step} ${serverMessage(err, "Please try again.")}`);
    } finally {
      setSaving(false);
      onSaved();
    }
  };

  return (
    <form onSubmit={save} noValidate className="grid gap-4">
      <div className="pb-2 pt-0.5"><RequiredNote /></div>

      <div className="grid grid-cols-[1fr_1.6fr] gap-3 sm:grid-cols-[1fr_2.5fr]">
        <PhotoTile label="Profile picture" shape="round" current={person.avatar} picked={avatar} onPick={setAvatar} cropTitle="Crop profile picture" cropHint="Best size: 500 × 500 px" />
        {station && (
          <>
            <PhotoTile label="Station logo" current={station.logo} picked={logo} onPick={setLogo} cropTitle="Crop station logo" cropHint="Best size: 500 × 500 px, transparent PNG" />
            <PhotoTile className="col-span-2" label="Cover photo" shape="wide" aspect={16 / 9} current={station.coverImage} picked={cover} onPick={setCover} cropTitle="Crop cover photo" cropHint="Best size: 1600 × 900 px" />
          </>
        )}
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">
        Best size: 500 × 500 px{station ? " for the profile picture and logo (transparent PNG), 1600 × 900 px for the cover photo" : ""}. PNG, JPG or WebP up to 20 MB.
      </p>

      <Field label="Display name" required className={FIELD} error={tried && nameError}>
        <TextInput className={INPUT} value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" aria-invalid={tried && !!nameError} />
      </Field>
      <Field label="Email" className={FIELD} error={tried && emailError}>
        <TextInput className={INPUT} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="Optional" aria-invalid={tried && !!emailError} />
      </Field>
      <Field label="Phone number" className={FIELD}>
        <TextInput className={INPUT} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="Optional" />
      </Field>

      {station && (
        <>
          <Field label="Station name" required className={FIELD} error={tried && stationError}>
            <TextInput className={INPUT} value={stationName} onChange={(e) => setStationName(e.target.value)} placeholder="For example Capital FM" aria-invalid={tried && !!stationError} />
          </Field>
          <Field label="Station description" className={FIELD}>
            <TextArea className={INPUT} value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Tell listeners about your station" />
          </Field>
        </>
      )}
      {stationId && !station && (
        <p className="text-[13px] text-muted-foreground">
          Your station&apos;s details could not be loaded.{" "}
          <button type="button" onClick={onRetryStation} className="text-link hover:underline">Try again</button>
        </p>
      )}

      <FormError>{failure}</FormError>
      <SaveButton loading={saving} />
    </form>
  );
}
