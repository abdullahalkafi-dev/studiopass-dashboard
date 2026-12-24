"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { DialogConfirm, Field, SelectInput, TextInput } from "@/components/va/dialog";
import { IconAction, Panel } from "@/components/va/pieces";
import { ShowPicker } from "@/components/va/pickers";
import { GhostAction } from "@/components/va/toolbar";
import { useCreatePollMutation } from "@/features/poll/pollApi";
import { useUploadOptionImageMutation } from "@/features/status/statusApi";
import { tableDate } from "@/utils/table-format";
import { PhotoPicker, toWebp } from "./photo-picker";
import { FormFooter, apiMessage } from "./shared";

interface OptionDraft {
  key: number;
  label: string;
  imageUrl: string;
  uploading?: boolean;
}

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;
const DURATIONS = [["", "No limit"], ["1", "1 hour"], ["3", "3 hours"], ["12", "12 hours"], ["24", "24 hours"], ["72", "3 days"]] as const;

/** Question poll for a Radio or TV station. */
export function StationPollForm({ stationId, timezone, onCreated }: { stationId: string; timezone: string; onCreated: () => void }) {
  const [createPoll, { isLoading }] = useCreatePollMutation();
  const [uploadImage] = useUploadOptionImageMutation();
  const [question, setQuestion] = useState("");
  const [showId, setShowId] = useState("");
  const [hours, setHours] = useState("");
  const [endsAt, setEndsAt] = useState<Date | null>(null);
  const [options, setOptions] = useState<OptionDraft[]>([{ key: 1, label: "", imageUrl: "" }, { key: 2, label: "", imageUrl: "" }]);
  const [errors, setErrors] = useState<{ question?: string; options?: string; server?: string }>({});

  const change = (key: number, patch: Partial<OptionDraft>) => setOptions((list) => list.map((o) => (o.key === key ? { ...o, ...patch } : o)));

  const addImage = async (key: number, file: File) => {
    change(key, { uploading: true });
    try {
      const res = await uploadImage(await toWebp(file, "option.webp")).unwrap();
      const path = res.data?.optionImage || res.data?.media;
      if (!path) throw new Error("no path");
      change(key, { imageUrl: path, uploading: false });
    } catch (err) {
      change(key, { uploading: false });
      toast.error(apiMessage(err, "The photo could not be uploaded. Please try again."));
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const filled = options.filter((o) => o.label.trim());
    const found = {
      question: question.trim() ? undefined : "Enter the poll question.",
      options: filled.length < MIN_OPTIONS ? "Enter at least 2 options." : undefined,
    };
    setErrors(found);
    if (found.question || found.options) return;
    try {
      await createPoll({
        stationId,
        question: question.trim(),
        options: filled.map((o) => ({ label: o.label.trim(), imageUrl: o.imageUrl || undefined })),
        showId: showId || undefined,
        expiresAt: hours ? new Date(Date.now() + Number(hours) * 3_600_000).toISOString() : undefined,
      }).unwrap();
      toast.success("Poll created.");
      onCreated();
    } catch (err) {
      setErrors({ server: apiMessage(err, "The poll could not be created. Please try again.") });
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Panel title="Poll details">
        <div className="space-y-[15px]">
          <Field label="Poll question" required error={errors.question}>
            <TextInput value={question} maxLength={500} aria-invalid={!!errors.question} placeholder="What should we play next?" onChange={(e) => setQuestion(e.target.value)} />
          </Field>
          <div className="grid items-start gap-3 sm:grid-cols-2">
            <Field label="Show" htmlFor="poll-show">
              <ShowPicker id="poll-show" station={stationId} value={showId} onChange={setShowId} />
            </Field>
            <Field label="Poll duration" hint={endsAt ? `Closes about ${tableDate(endsAt, timezone)} (${timezone})` : "The poll stays open until you close it."}>
              <SelectInput
                value={hours}
                onChange={(e) => {
                  setHours(e.target.value);
                  setEndsAt(e.target.value ? new Date(Date.now() + Number(e.target.value) * 3_600_000) : null);
                }}
              >
                {DURATIONS.map(([v, label]) => <option key={label} value={v}>{label}</option>)}
              </SelectInput>
            </Field>
          </div>
        </div>
      </Panel>

      <Panel
        title={`Options (${options.length} of ${MAX_OPTIONS})`}
        action={
          options.length < MAX_OPTIONS && (
            <GhostAction onClick={() => setOptions((list) => [...list, { key: Math.max(...list.map((o) => o.key)) + 1, label: "", imageUrl: "" }])}>
              <Plus size={17} />Add option
            </GhostAction>
          )
        }
      >
        <div className="space-y-[15px]">
          {options.map((o, i) => (
            <Field key={o.key} label={`Option ${i + 1}`} required={i < MIN_OPTIONS} htmlFor={`poll-option-${o.key}`}>
              <div className="flex flex-wrap items-center gap-2">
                <TextInput id={`poll-option-${o.key}`} value={o.label} maxLength={100} className="min-w-[160px] flex-1" onChange={(e) => change(o.key, { label: e.target.value })} />
                <PhotoPicker label={`photo for option ${i + 1}`} value={o.imageUrl} uploading={o.uploading} onPick={(f) => addImage(o.key, f)} onRemove={() => change(o.key, { imageUrl: "" })} />
                {options.length > MIN_OPTIONS && <IconAction kind="delete" label={`Remove option ${i + 1}`} onClick={() => setOptions((list) => list.filter((x) => x.key !== o.key))} />}
              </div>
            </Field>
          ))}
          {errors.options && <p role="alert" className="text-xs text-danger-ink">{errors.options}</p>}
        </div>
      </Panel>

      <FormFooter cancelHref="/campaigns/polls" error={errors.server}>
        <DialogConfirm type="submit" loading={isLoading} disabled={options.some((o) => o.uploading)}>Create poll</DialogConfirm>
      </FormFooter>
    </form>
  );
}
