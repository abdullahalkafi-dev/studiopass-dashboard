"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DialogCancel, DialogConfirm, Field, RequiredNote, TextArea, TextInput, VaDialog } from "@/components/va/dialog";
import { useUpdateChannelPollMutation } from "@/features/channelPoll/channelPollApi";
import { useUpdatePollMutation } from "@/features/poll/pollApi";
import { ConfirmDialog, apiMessage } from "./shared";

export interface PollTarget {
  id: string;
  text: string;
  description?: string;
}
type Kind = "station" | "channel";

function useSavePoll(kind: Kind) {
  const [updateStation, a] = useUpdatePollMutation();
  const [updateChannel, b] = useUpdateChannelPollMutation();
  const save = (id: string, change: { text?: string; description?: string; status?: string }) => {
    const { text, ...rest } = change;
    return kind === "station" ? updateStation({ id, question: text, status: rest.status }).unwrap() : updateChannel({ id, title: text, ...rest }).unwrap();
  };
  return { save, saving: a.isLoading || b.isLoading };
}

/** Changes the wording. Options, nominees and dates are fixed once a poll exists. */
export function EditPollDialog({ kind, poll, onClose }: { kind: Kind; poll: PollTarget; onClose: () => void }) {
  const { save, saving } = useSavePoll(kind);
  const [text, setText] = useState(poll.text);
  const [description, setDescription] = useState(poll.description ?? "");
  const [error, setError] = useState("");
  const isStation = kind === "station";

  return (
    <VaDialog
      title="Edit poll"
      onClose={onClose}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim()) return setError(isStation ? "Enter the poll question." : "Enter the poll title.");
        try {
          await save(poll.id, { text: text.trim(), ...(isStation ? {} : { description: description.trim() }) });
          toast.success("Poll updated.");
          onClose();
        } catch (err) {
          setError(apiMessage(err, "The poll could not be saved. Please try again."));
        }
      }}
      footer={
        <>
          <DialogCancel onClick={onClose} />
          <DialogConfirm type="submit" loading={saving}>Save</DialogConfirm>
        </>
      }
    >
      <RequiredNote>Required field. {isStation ? "Options" : "Categories, nominees"} and dates can&apos;t be changed after a poll is created.</RequiredNote>
      <Field label={isStation ? "Poll question" : "Poll title"} required error={error}>
        <TextInput data-autofocus value={text} maxLength={isStation ? 500 : 200} onChange={(e) => { setText(e.target.value); setError(""); }} />
      </Field>
      {!isStation && (
        <Field label="Description">
          <TextArea value={description} maxLength={2000} onChange={(e) => setDescription(e.target.value)} />
        </Field>
      )}
    </VaDialog>
  );
}

export function ClosePollDialog({ kind, poll, onClose }: { kind: Kind; poll: PollTarget; onClose: () => void }) {
  const { save, saving } = useSavePoll(kind);
  return (
    <ConfirmDialog
      title="Close poll"
      confirm="Close poll"
      loading={saving}
      onClose={onClose}
      onConfirm={async () => {
        try {
          await save(poll.id, { status: "completed" });
          toast.success("Poll closed.");
          onClose();
        } catch (err) {
          toast.error(apiMessage(err, "The poll could not be closed. Please try again."));
        }
      }}
    >
      <p className="font-medium">{poll.text}</p>
      <p className="mt-2 text-muted-foreground">Voting stops now. The votes so far stay in the results.</p>
    </ConfirmDialog>
  );
}
