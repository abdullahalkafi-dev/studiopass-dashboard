"use client";

import { useMemo, useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { FormProvider, useFieldArray, useForm, useFormContext, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { DialogConfirm, Field, SelectInput, TextArea, TextInput } from "@/components/va/dialog";
import { IconAction, Panel } from "@/components/va/pieces";
import { GhostAction } from "@/components/va/toolbar";
import { useCreateChannelPollMutation } from "@/features/channelPoll/channelPollApi";
import { useUploadStatusMediaMutation } from "@/features/status/statusApi";
import { toZonedInput } from "@/utils/table-format";
import { toUtcIsoString } from "@/utils/time-utils";
import { PhotoPicker, toWebp } from "./photo-picker";
import { FormFooter, apiMessage } from "./shared";

// The server accepts a start up to 15 minutes ago, so filling in the form may take a while
const LATE_START_MS = 15 * 60_000;

const base = z.object({
  title: z.string().min(1, "Enter the poll title.").max(200, "Use 200 characters or fewer."),
  description: z.string().max(2000, "Use 2,000 characters or fewer.").optional(),
  categories: z
    .array(
      z.object({
        name: z.string().min(1, "Enter the category name.").max(100, "Use 100 characters or fewer."),
        nominees: z
          .array(
            z.object({
              name: z.string().min(1, "Enter the nominee's name.").max(100, "Use 100 characters or fewer."),
              photo: z.string().optional(),
              description: z.string().max(500, "Use 500 characters or fewer.").optional(),
            }),
          )
          .min(2, "Each category needs at least 2 nominees."),
      }),
    )
    .min(1, "Add at least 1 category."),
  billingMode: z.enum(["credits", "free"]),
  creditCost: z.number({ invalid_type_error: "Enter a number." }).min(0),
  startDate: z.string().min(1, "Choose when voting starts."),
  endDate: z.string().min(1, "Choose when voting ends."),
});
type Values = z.infer<typeof base>;

// Dates are typed in the station's zone, which may not be the zone of this computer
const schemaFor = (timezone: string) =>
  base.superRefine((v, ctx) => {
    const start = Date.parse(toUtcIsoString(v.startDate, timezone));
    const end = Date.parse(toUtcIsoString(v.endDate, timezone));
    const issue = (path: "startDate" | "endDate", message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
    if (start < Date.now() - LATE_START_MS) issue("startDate", "The start can't be in the past.");
    if (end <= start) issue("endDate", "The end must be after the start.");
  });

const newNominee = () => ({ name: "", photo: "", description: "" });
const newCategory = () => ({ name: "", nominees: [newNominee(), newNominee()] });

function CategoryPanel({ index, onRemove }: { index: number; onRemove?: () => void }) {
  const { control, register, setValue, formState: { errors } } = useFormContext<Values>();
  const { fields, append, remove } = useFieldArray({ control, name: `categories.${index}.nominees` });
  const nominees = useWatch({ control, name: `categories.${index}.nominees` });
  const [uploadPhoto] = useUploadStatusMediaMutation();
  const [uploading, setUploading] = useState<number | null>(null);
  const problem = errors.categories?.[index];

  const addPhoto = async (i: number, file: File) => {
    setUploading(i);
    try {
      const res = await uploadPhoto(await toWebp(file, `${file.name.split(".")[0]}.webp`)).unwrap();
      const path = res?.data?.media || res?.data?.optionImage;
      if (!path) throw new Error("no path");
      setValue(`categories.${index}.nominees.${i}.photo`, path, { shouldDirty: true });
    } catch (err) {
      toast.error(apiMessage(err, "The photo could not be uploaded. Please try again."));
    } finally {
      setUploading(null);
    }
  };

  return (
    <Panel title={`Category ${index + 1}`} action={onRemove && <IconAction kind="delete" label={`Remove category ${index + 1}`} onClick={onRemove} />}>
      <div className="space-y-[15px]">
        <Field label="Category name" required error={problem?.name?.message}>
          <TextInput placeholder="Presenter of the Year" aria-invalid={!!problem?.name} {...register(`categories.${index}.name`)} />
        </Field>
        {fields.map((f, i) => {
          const issue = problem?.nominees?.[i];
          return (
            <fieldset key={f.id} className="min-w-0 rounded-lg border border-border p-3 sm:p-4">
              <legend className="px-1.5 text-[13px] font-medium">Nominee {i + 1}</legend>
              <div className="grid items-start gap-3 sm:grid-cols-2">
                <Field label="Name" required error={issue?.name?.message}>
                  <TextInput aria-invalid={!!issue?.name} {...register(`categories.${index}.nominees.${i}.name`)} />
                </Field>
                <Field label="Role or short bio" error={issue?.description?.message}>
                  <TextInput {...register(`categories.${index}.nominees.${i}.description`)} />
                </Field>
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <PhotoPicker
                  label={`photo for nominee ${i + 1}`}
                  value={nominees?.[i]?.photo}
                  uploading={uploading === i}
                  onPick={(file) => addPhoto(i, file)}
                  onRemove={() => setValue(`categories.${index}.nominees.${i}.photo`, "", { shouldDirty: true })}
                />
                {fields.length > 2 && <IconAction kind="delete" label={`Remove nominee ${i + 1}`} disabled={uploading !== null} onClick={() => remove(i)} />}
              </div>
            </fieldset>
          );
        })}
        <GhostAction onClick={() => append(newNominee())}><Plus size={17} />Add nominee</GhostAction>
      </div>
    </Panel>
  );
}

/** Vote with categories and nominees for a channel. `picker` is the channel field when the person can choose one. */
export function ChannelPollForm({
  stationId,
  timezone,
  place,
  picker,
  cancelHref,
  onCreated,
}: {
  stationId: string;
  timezone: string;
  /** Country name shown next to the time zone */
  place?: string;
  picker?: (error?: string) => ReactNode;
  cancelHref: string;
  onCreated: () => void;
}) {
  const [createPoll, { isLoading }] = useCreateChannelPollMutation();
  const [openedAt] = useState(() => new Date());
  const [stationError, setStationError] = useState("");
  const [serverError, setServerError] = useState("");
  const schema = useMemo(() => schemaFor(timezone), [timezone]);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { title: "", description: "", billingMode: "free", creditCost: 1, startDate: "", endDate: "", categories: [newCategory()] },
  });
  const { control, register, handleSubmit, setValue, formState: { errors } } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "categories" });
  const billingMode = useWatch({ control, name: "billingMode" });
  const startDate = useWatch({ control, name: "startDate" });
  const earliest = toZonedInput(openedAt, timezone);

  const submit = async (v: Values) => {
    if (!stationId) return;
    setServerError("");
    try {
      await createPoll({ ...v, startDate: toUtcIsoString(v.startDate, timezone), endDate: toUtcIsoString(v.endDate, timezone), station: stationId }).unwrap();
      toast.success("Channel poll created.");
      onCreated();
    } catch (err) {
      setServerError(apiMessage(err, "The channel poll could not be created. Please try again."));
    }
  };

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          setStationError(stationId ? "" : "Choose a channel.");
          void handleSubmit(submit)(e);
        }}
      >
        <Panel title="Poll details">
          <div className="space-y-[15px]">
            {picker?.(stationId ? undefined : stationError)}
            <Field label="Poll title" required error={errors.title?.message}>
              <TextInput placeholder="Media Awards 2027" aria-invalid={!!errors.title} {...register("title")} />
            </Field>
            <Field label="Description" error={errors.description?.message}>
              <TextArea placeholder="Rules, prizes or how nominees were chosen" {...register("description")} />
            </Field>
          </div>
        </Panel>

        <Panel title="Dates and cost" action={<span className="text-[13px] text-muted-foreground">Time zone: {timezone}{place ? ` (${place})` : ""}</span>}>
          <div className="grid items-start gap-3 sm:grid-cols-2">
            <Field label="Start date" required error={errors.startDate?.message}>
              <TextInput type="datetime-local" min={earliest} aria-invalid={!!errors.startDate} {...register("startDate")} />
            </Field>
            <Field label="End date" required error={errors.endDate?.message}>
              <TextInput type="datetime-local" min={startDate || earliest} aria-invalid={!!errors.endDate} {...register("endDate")} />
            </Field>
          </div>
          <GhostAction className="mt-3" onClick={() => setValue("startDate", toZonedInput(new Date(), timezone), { shouldValidate: true, shouldDirty: true })}>Start now</GhostAction>
          <div className="mt-[15px] grid items-start gap-3 sm:grid-cols-2">
            <Field label="Voting">
              <SelectInput {...register("billingMode")}>
                <option value="free">Free</option>
                <option value="credits">Paid with credits</option>
              </SelectInput>
            </Field>
            {billingMode === "credits" && (
              <Field label="Credits per vote" required error={errors.creditCost?.message}>
                <TextInput type="number" min={1} aria-invalid={!!errors.creditCost} {...register("creditCost", { valueAsNumber: true })} />
              </Field>
            )}
          </div>
        </Panel>

        {fields.map((f, i) => (
          <CategoryPanel key={f.id} index={i} onRemove={fields.length > 1 ? () => remove(i) : undefined} />
        ))}
        <GhostAction onClick={() => append(newCategory())}><Plus size={17} />Add category</GhostAction>

        <FormFooter cancelHref={cancelHref} error={serverError || (Object.keys(errors).length || (stationError && !stationId) ? "Some fields need your attention." : "")}>
          <DialogConfirm type="submit" loading={isLoading}>Publish channel poll</DialogConfirm>
        </FormFooter>
      </form>
    </FormProvider>
  );
}
