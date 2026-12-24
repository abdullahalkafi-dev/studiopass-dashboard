"use client";

import type { ReactNode } from "react";
import { TableWrap, ToneBadge } from "@/components/va/pieces";
import { CodeBlock, InlineCode } from "./code-block";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";
const ENDPOINT = "GET /api/v1/station-api/messages";
const CURL = `curl -H "x-api-key: YOUR_API_KEY" "${API_URL}/station-api/messages?limit=10"`;

const RESPONSE = JSON.stringify(
  {
    success: true,
    data: [
      {
        id: "665f1a2b...",
        type: "text",
        content: "Hello!",
        imageUrl: null,
        msisdn: "+2567*****091",
        show: "Morning Drive",
        user: { name: "John Doe", avatar: "http://localhost:9000/studiopass/avatars/user123.webp" },
        sentToOutputAt: "2026-07-05T09:15:00Z",
        createdAt: "2026-07-05T09:10:00Z",
      },
      {
        id: "665f1a2c...",
        type: "image",
        content: "http://localhost:9000/studiopass/scaled-1000156928-20260809-6f7f48b8.webp",
        imageUrl: "http://localhost:9000/studiopass/scaled-1000156928-20260809-6f7f48b8.webp",
        msisdn: "+2567*****091",
        show: "Morning Drive",
        user: { name: "John Doe", avatar: null },
        sentToOutputAt: "2026-07-05T09:16:00Z",
        createdAt: "2026-07-05T09:11:00Z",
      },
    ],
  },
  null,
  2,
);

const PARAMS: [string, string, boolean, string][] = [
  ["apiKey", "string", true, "Your station API key. You can send it in the x-api-key header instead."],
  ["limit", "number", false, "Most messages to return (default 20, highest 100)"],
  ["show", "string", false, "Only messages of this show (exact name, capital letters do not matter)"],
  ["before", "ISO date", false, "For the next page: messages before this date"],
];

const FIELDS: [string, string, ReactNode][] = [
  ["type", "string", <><InlineCode>&quot;text&quot;</InlineCode> or <InlineCode>&quot;image&quot;</InlineCode>, the kind of message</>],
  ["content", "string", "The text of a text message, or the full image URL of an image message"],
  ["imageUrl", "string | null", <>Full public URL of the image, or <InlineCode>null</InlineCode> for a text message</>],
  ["msisdn", "string", "The listener's phone number with the middle digits hidden"],
  ["show", "string", "Name of the show the message was sent to"],
  ["user", "object | null", <>The listener: <InlineCode>name</InlineCode> and full <InlineCode>avatar</InlineCode> URL</>],
  ["sentToOutputAt", "ISO date", "When the message was sent to the output screen"],
  ["createdAt", "ISO date", "When the listener sent the message"],
];

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid min-w-0 grid-cols-1 gap-2.5">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function ApiDocs() {
  return (
    <div className="grid max-w-[900px] grid-cols-1 gap-6">
      <Part title="Endpoint"><CodeBlock code={ENDPOINT} copyLabel="Copy endpoint" wrap /></Part>
      <Part title="Query parameters">
        <TableWrap boxed>
          <table className="min-w-[620px]">
            <thead><tr><th>Parameter</th><th>Type</th><th>Required</th><th>Description</th></tr></thead>
            <tbody>
              {PARAMS.map(([name, type, required, text]) => (
                <tr key={name}>
                  <td><InlineCode>{name}</InlineCode></td>
                  <td className="whitespace-nowrap">{type}</td>
                  <td><ToneBadge tone={required ? "info" : "off"}>{required ? "Required" : "Optional"}</ToneBadge></td>
                  <td>{text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Part>
      <Part title="Example request"><CodeBlock code={CURL} copyLabel="Copy example request" wrap /></Part>
      <Part title="Example response"><CodeBlock code={RESPONSE} copyLabel="Copy example response" /></Part>
      <Part title="Response fields">
        <TableWrap boxed>
          <table className="min-w-[620px]">
            <thead><tr><th>Field</th><th>Type</th><th>Description</th></tr></thead>
            <tbody>
              {FIELDS.map(([name, type, text]) => (
                <tr key={name}>
                  <td><InlineCode>{name}</InlineCode></td>
                  <td className="whitespace-nowrap">{type}</td>
                  <td>{text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Part>
    </div>
  );
}
