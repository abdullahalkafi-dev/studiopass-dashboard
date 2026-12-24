"use client";

import { useState, type FormEvent } from "react";
import { DialogConfirm, Field, TextInput } from "@/components/va/dialog";
import { useLazyTestApiEndpointQuery } from "@/features/station-api/stationApiKeyApi";
import { CodeBlock } from "./code-block";
import { errorText } from "./key-dialogs";

/** Sends one real request with the pasted key and shows the answer. */
export function ApiPlayground() {
  const [apiKey, setApiKey] = useState("");
  const [limit, setLimit] = useState("10");
  const [show, setShow] = useState("");
  const [answer, setAnswer] = useState("");
  const [send, { isFetching }] = useLazyTestApiEndpointQuery();
  const amount = Number(limit);
  const badLimit = !Number.isInteger(amount) || amount < 1 || amount > 100;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim() || badLimit) return;
    setAnswer("");
    try {
      const result = await send({ apiKey: apiKey.trim(), limit: amount, show: show.trim() || undefined }).unwrap();
      setAnswer(JSON.stringify(result, null, 2));
    } catch (err) {
      setAnswer(JSON.stringify({ error: errorText(err, "The request failed.") }, null, 2));
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <form onSubmit={submit} noValidate className="grid content-start gap-4">
        <Field label="API key" required>
          <TextInput value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="Paste a key (sp_...)" autoComplete="off" spellCheck={false} />
        </Field>
        <Field label="Limit" hint="1 to 100 messages" error={badLimit ? "Enter a number from 1 to 100." : undefined}>
          <TextInput type="number" min={1} max={100} value={limit} onChange={(e) => setLimit(e.target.value)} />
        </Field>
        <Field label="Show">
          <TextInput value={show} onChange={(e) => setShow(e.target.value)} placeholder="Every show" />
        </Field>
        <div>
          <DialogConfirm type="submit" loading={isFetching} disabled={!apiKey.trim() || badLimit}>Send request</DialogConfirm>
        </div>
      </form>
      <section className="grid min-w-0 content-start gap-1">
        <h2 className="text-[13px] font-medium">Response</h2>
        {answer ? (
          <CodeBlock code={answer} copyLabel="Copy response" wrap />
        ) : (
          <p className="grid min-h-[230px] place-items-center rounded-lg border border-border bg-background px-4 text-center text-[13px] text-muted-foreground">
            {isFetching ? "Waiting for the answer…" : "Paste a key and send a request to see the answer here."}
          </p>
        )}
      </section>
    </div>
  );
}
