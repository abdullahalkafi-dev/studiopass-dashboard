"use client";

import { useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { FormProvider, useFieldArray, useForm, useFormContext, useWatch } from "react-hook-form";
import { z } from "zod";
import { FormFooter } from "@/components/campaigns/shared";
import { DialogConfirm, Field, RequiredNote, SelectInput, TextArea, TextInput } from "@/components/va/dialog";
import { IconAction, Panel } from "@/components/va/pieces";
import { GhostAction } from "@/components/va/toolbar";
import { useGetPrizeTypesQuery } from "@/features/prizeType/prizeTypeApi";
import { ChallengeBannerField } from "./challenge-banner-field";
import { CHALLENGE_TYPES, isMoneyPrize } from "./challenge-info";

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 10;

const schema = z
  .object({
    title: z.string().min(1, "Enter the challenge title.").max(200, "Use 200 characters or fewer."),
    type: z.enum(["quiz", "fastest_answer", "question_of_day"]),
    description: z.string().min(1, "Enter a description.").max(2000, "Use 2,000 characters or fewer."),
    instructions: z.string().max(2000, "Use 2,000 characters or fewer.").optional(),
    start: z.string().min(1, "Choose when the challenge starts."),
    end: z.string().min(1, "Choose when the challenge ends."),
    prizeTypeKey: z.string().min(1, "Choose a prize type."),
    prizeValue: z.string().min(1, "Enter the prize."),
    numberOfWinners: z.number({ invalid_type_error: "Enter a number." }).int("Enter a whole number.").min(1, "At least 1 winner is needed."),
    sponsorName: z.string().optional(),
    collectionInstructions: z.string().optional(),
    billingMode: z.enum(["credits", "free"]),
    creditCost: z.number({ invalid_type_error: "Enter a number." }).min(0),
    questions: z
      .array(
        z.object({
          text: z.string().min(1, "Enter the question."),
          options: z.array(z.object({ label: z.string().min(1, "Enter this answer."), isCorrect: z.boolean() })).min(MIN_OPTIONS).max(MAX_OPTIONS),
          timeLimit: z.number().optional(),
        }),
      )
      .min(1, "Add at least 1 question."),
  })
  .superRefine((v, ctx) => {
    // Both are wall-clock values in the same zone, so they compare as text
    if (v.end <= v.start) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["end"], message: "The end must be after the start." });
  });

export type ChallengeValues = z.infer<typeof schema>;

const newQuestion = (): ChallengeValues["questions"][number] => ({ text: "", options: [{ label: "", isCorrect: true }, { label: "", isCorrect: false }], timeLimit: 30 });

export const EMPTY_CHALLENGE: ChallengeValues = {
  title: "",
  type: "quiz",
  description: "",
  instructions: "",
  start: "",
  end: "",
  prizeTypeKey: "mobile_money",
  prizeValue: "",
  numberOfWinners: 1,
  sponsorName: "",
  collectionInstructions: "",
  billingMode: "free",
  creditCost: 1,
  questions: [newQuestion()],
};

/** Date and time fields the API expects */
export const toSchedule = (v: ChallengeValues) => ({ startDate: v.start.slice(0, 10), startTime: v.start.slice(11, 16), endDate: v.end.slice(0, 10), endTime: v.end.slice(11, 16) });

function QuestionFields({ index, onRemove }: { index: number; onRemove?: () => void }) {
  const { control, register, setValue, formState: { errors } } = useFormContext<ChallengeValues>();
  const { fields, append, remove } = useFieldArray({ control, name: `questions.${index}.options` });
  const options = useWatch({ control, name: `questions.${index}.options` });
  const problem = errors.questions?.[index];
  const markCorrect = (i: number) => fields.forEach((_, j) => setValue(`questions.${index}.options.${j}.isCorrect`, i === j, { shouldDirty: true }));

  return (
    <fieldset className="min-w-0 rounded-lg border border-border p-3 sm:p-4">
      <legend className="px-1.5 text-[13px] font-medium">Question {index + 1}</legend>
      <div className="flex items-start gap-2">
        <Field label="Question" required className="flex-1" error={problem?.text?.message}>
          <TextInput aria-invalid={!!problem?.text} {...register(`questions.${index}.text`)} />
        </Field>
        {onRemove && <span className="pt-[29px]"><IconAction kind="delete" label={`Remove question ${index + 1}`} onClick={onRemove} /></span>}
      </div>
      <p className="mb-2 mt-3 text-[13px] font-medium">Answers <span className="font-normal text-muted-foreground">(select the correct one)</span></p>
      <div className="space-y-2">
        {fields.map((f, i) => {
          const letter = String.fromCharCode(65 + i);
          const issue = problem?.options?.[i]?.label?.message;
          return (
            <div key={f.id}>
              <div className="flex items-center gap-2">
                <label className="grid h-[33px] w-[33px] shrink-0 cursor-pointer place-items-center" title={`Answer ${letter} is correct`}>
                  <input type="radio" name={`question-${index}-correct`} aria-label={`Answer ${letter} is correct`} checked={options?.[i]?.isCorrect === true} onChange={() => markCorrect(i)} className="h-[18px] w-[18px] accent-link" />
                </label>
                <TextInput aria-label={`Answer ${letter}`} aria-invalid={!!issue} placeholder={`Answer ${letter}`} {...register(`questions.${index}.options.${i}.label`)} />
                {fields.length > MIN_OPTIONS && (
                  <IconAction
                    kind="delete"
                    label={`Remove answer ${letter}`}
                    onClick={() => {
                      // One answer must stay marked as correct
                      if (options?.[i]?.isCorrect) setValue(`questions.${index}.options.${i === 0 ? 1 : 0}.isCorrect`, true, { shouldDirty: true });
                      remove(i);
                    }}
                  />
                )}
              </div>
              {issue && <p role="alert" className="ml-[41px] mt-1 text-xs text-danger-ink">{issue}</p>}
            </div>
          );
        })}
      </div>
      {fields.length < MAX_OPTIONS && <GhostAction className="mt-3" onClick={() => append({ label: "", isCorrect: false })}><Plus size={17} />Add answer</GhostAction>}
    </fieldset>
  );
}

/**
 * Create and edit form. `locked` is a challenge that already started or ended: only its texts and banner
 * can change, and `onSave` then gets the other values as they were.
 */
export function ChallengeForm({
  defaults,
  channelField,
  channelMissing,
  fixedType,
  locked,
  timezone,
  currency,
  banner,
  submitLabel,
  saving,
  error,
  onSave,
}: {
  defaults: ChallengeValues;
  channelField: (tried: boolean) => ReactNode;
  channelMissing?: boolean;
  /** The type can't change once the challenge exists */
  fixedType?: boolean;
  locked?: boolean;
  timezone: string;
  currency: string;
  banner: { file: File | null; onFileChange: (f: File | null) => void; existing?: string | null; onRemove?: () => void };
  submitLabel: string;
  saving: boolean;
  error?: string;
  onSave: (values: ChallengeValues, prize: { prizeType?: string; prizeLabel: string }) => void;
}) {
  const { data: prizeTypes = [] } = useGetPrizeTypesQuery();
  const form = useForm<ChallengeValues>({ resolver: zodResolver(schema), defaultValues: defaults });
  const { control, register, handleSubmit, trigger, getValues, formState: { errors } } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "questions" });
  const prizeKey = useWatch({ control, name: "prizeTypeKey" });
  const billingMode = useWatch({ control, name: "billingMode" });
  const [tried, setTried] = useState(false);

  const prize = prizeTypes.find((p) => p.key === prizeKey);
  const isMoney = isMoneyPrize(prizeKey);
  const isCredits = prizeKey === "bonus_credits";
  const prizeName = isMoney ? `Amount per winner (${currency})` : isCredits ? "Credits per winner" : "Prize";

  const save = (values: ChallengeValues) => {
    if (!channelMissing) onSave(values, { prizeType: prize?._id, prizeLabel: prize?.label || values.prizeTypeKey });
  };

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="max-w-[900px] space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setTried(true);
          if (!locked) return handleSubmit(save)(e);
          if (await trigger(["title", "description", "instructions"])) save(getValues());
        }}
      >
        <Panel title="Challenge details">
          <div className="space-y-[15px]">
            <RequiredNote />
            {channelField(tried)}
            <Field label="Challenge title" required error={errors.title?.message}>
              <TextInput placeholder="Friday music quiz" aria-invalid={!!errors.title} {...register("title")} />
            </Field>
            <div className="grid items-start gap-3 sm:grid-cols-2">
              <Field label="Challenge type" required={!fixedType}>
                <SelectInput disabled={fixedType} {...(fixedType ? { value: defaults.type, onChange: () => {} } : register("type"))}>
                  {CHALLENGE_TYPES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </SelectInput>
              </Field>
              <fieldset disabled={locked} className="min-w-0">
                <Field label="Number of winners" required error={errors.numberOfWinners?.message}>
                  <TextInput type="number" min={1} aria-invalid={!!errors.numberOfWinners} {...register("numberOfWinners", { valueAsNumber: true })} />
                </Field>
              </fieldset>
            </div>
            <Field label="Description" required error={errors.description?.message}>
              <TextArea placeholder="What the challenge is about" aria-invalid={!!errors.description} {...register("description")} />
            </Field>
            <Field label="Instructions for listeners" error={errors.instructions?.message}>
              <TextArea placeholder="How to take part" {...register("instructions")} />
            </Field>
            <ChallengeBannerField {...banner} />
          </div>
        </Panel>

        <fieldset disabled={locked} className="min-w-0 space-y-4">
          <Panel title="Start and end" action={<span className="text-[13px] text-muted-foreground">Time zone: {timezone}</span>}>
            <div className="grid items-start gap-3 sm:grid-cols-2">
              <Field label="Start date" required error={errors.start?.message}>
                <TextInput type="datetime-local" aria-invalid={!!errors.start} {...register("start")} />
              </Field>
              <Field label="End date" required error={errors.end?.message}>
                <TextInput type="datetime-local" aria-invalid={!!errors.end} {...register("end")} />
              </Field>
            </div>
          </Panel>

          <Panel title="Prize and entry">
            <div className="grid items-start gap-x-3 gap-y-[15px] sm:grid-cols-2">
              <Field label="Prize type" required error={errors.prizeTypeKey?.message}>
                <SelectInput {...register("prizeTypeKey")} value={prizeKey}>
                  {!prize && <option value={prizeKey}>{prizeTypes.length ? prizeKey : "Loading…"}</option>}
                  {prizeTypes.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
                </SelectInput>
              </Field>
              <Field label={prizeName} required error={errors.prizeValue?.message}>
                <TextInput placeholder={isMoney ? "20000" : isCredits ? "20" : "Branded hoodie"} aria-invalid={!!errors.prizeValue} {...register("prizeValue")} />
              </Field>
              {(prize?.requiresSponsor || prizeKey === "external_gift") && (
                <Field label="Sponsor name">
                  <TextInput {...register("sponsorName")} />
                </Field>
              )}
              {(prize?.requiresInstructions || prize?.category === "physical") && (
                <Field label="How to collect the prize" className="sm:col-span-2">
                  <TextArea placeholder="Visit the studio with a valid ID" {...register("collectionInstructions")} />
                </Field>
              )}
              <Field label="Entry" className="sm:col-start-1">
                <SelectInput {...register("billingMode")}>
                  <option value="free">Free</option>
                  <option value="credits">Paid with credits</option>
                </SelectInput>
              </Field>
              {billingMode === "credits" && (
                <Field label="Credits to enter" required error={errors.creditCost?.message}>
                  <TextInput type="number" min={1} aria-invalid={!!errors.creditCost} {...register("creditCost", { valueAsNumber: true })} />
                </Field>
              )}
            </div>
          </Panel>

          <Panel title={`Questions (${fields.length})`}>
            <p className="-mt-2 mb-4 text-[13px] text-muted-foreground">Listeners must answer every question. In Fastest correct answer, the time bonus counts only when all answers are right.</p>
            <div className="space-y-4">
              {fields.map((f, i) => (
                <QuestionFields key={f.id} index={i} onRemove={fields.length > 1 ? () => remove(i) : undefined} />
              ))}
              <GhostAction onClick={() => append(newQuestion())}><Plus size={17} />Add question</GhostAction>
            </div>
          </Panel>
        </fieldset>

        <FormFooter cancelHref="/channels/challenges" error={error || (Object.keys(errors).length || (tried && channelMissing) ? "Some fields need your attention." : "")}>
          <DialogConfirm type="submit" loading={saving}>{submitLabel}</DialogConfirm>
        </FormFooter>
      </form>
    </FormProvider>
  );
}
