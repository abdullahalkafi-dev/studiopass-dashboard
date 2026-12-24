"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Ban, Pencil } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog, PageMessage, StatusCell, apiMessage, countryOf, idOf, useStationZone, type StationRef } from "@/components/campaigns/shared";
import { endOf, entryCost, prizeText, startOf, typeLabel, type Challenge, type ChallengeQuestion } from "@/components/challenges/challenge-info";
import { TablePagination } from "@/components/shared/table-pagination";
import { DetailRow, VaDialog } from "@/components/va/dialog";
import { PageTools } from "@/components/va/page-frame";
import { EmptyRow, Panel, TableWrap, ToneBadge } from "@/components/va/pieces";
import { GhostAction, PrimaryAction } from "@/components/va/toolbar";
import { useRole } from "@/contexts/role-context";
import { useCancelChallengeMutation, useGetAdminLeaderboardQuery, useGetChallengeByIdQuery } from "@/features/challenge/challengeApi";
import { useGetStationByIdQuery } from "@/features/station/stationApi";
import { resolveUrl } from "@/lib/utils";
import { count, tableDate } from "@/utils/table-format";

interface Entry {
  _id?: string;
  score?: number;
  timeTaken?: number;
  submittedAt?: string;
  answers?: { questionIndex: number; selectedOption: number; isCorrect?: boolean }[];
  user?: { _id?: string; fullName?: string; phone?: string; msisdn?: string };
}

const PER_PAGE = 50;
const LINK_BUTTON = "inline-flex h-[33px] items-center rounded-lg border border-border px-2.5 text-[13px] text-link hover:bg-tint";

function AnswersDialog({ entry, questions, timezone, crmLink, onClose }: { entry: Entry; questions: ChallengeQuestion[]; timezone: string; crmLink: boolean; onClose: () => void }) {
  return (
    <VaDialog title="Submitted answers" onClose={onClose}>
      <div className="-mt-3">
        <DetailRow label="Participant">{entry.user?.fullName || "User"}</DetailRow>
        <DetailRow label="Score">{entry.score ?? 0} of {questions.length}</DetailRow>
        <DetailRow label="Time taken">{entry.timeTaken ?? 0} seconds</DetailRow>
        {entry.submittedAt && <DetailRow label="Submitted">{tableDate(entry.submittedAt, timezone)}</DetailRow>}
      </div>
      <ol className="space-y-3">
        {questions.map((q, i) => {
          const answer = entry.answers?.find((a) => a.questionIndex === i);
          const right = answer?.isCorrect === true;
          return (
            <li key={i} className="space-y-1.5 rounded-lg border border-border p-3 text-[13px]">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium">{i + 1}. {q.text}</p>
                <ToneBadge tone={right ? "ok" : "bad"}>{right ? "Correct" : answer ? "Wrong" : "Not answered"}</ToneBadge>
              </div>
              <p className="text-muted-foreground">Chosen answer: {(answer && q.options?.[answer.selectedOption]?.label) || "—"}</p>
              <p className="text-muted-foreground">Correct answer: {q.options?.find((o) => o.isCorrect)?.label || "—"}</p>
            </li>
          );
        })}
      </ol>
      {crmLink && entry.user?._id && <Link href={`/crm/${entry.user._id}`} className={LINK_BUTTON}>Open CRM profile</Link>}
    </VaDialog>
  );
}

export default function ChallengeDetailPage() {
  const id = useParams().id as string;
  const role = useRole();
  const isTop = role === "super_admin" || role === "partner_admin";
  const zoneOf = useStationZone();
  const [page, setPage] = useState(1);
  const [cancelling, setCancelling] = useState(false);
  const [viewing, setViewing] = useState<Entry | null>(null);

  const { data, isLoading } = useGetChallengeByIdQuery(id);
  const { data: board, isLoading: boardLoading, isError: boardFailed } = useGetAdminLeaderboardQuery({ id, page, limit: PER_PAGE });
  const challenge: Challenge | undefined = data?.data;
  // The challenge only carries the channel's id
  const stationId = idOf(challenge?.station);
  const { data: stationData } = useGetStationByIdQuery(stationId, { skip: !stationId });
  const station: StationRef | undefined = stationData?.data;
  const [cancelChallenge, { isLoading: isCancelling }] = useCancelChallengeMutation();

  if (isLoading) return <PageMessage>Loading challenge…</PageMessage>;
  if (!challenge) return <PageMessage href="/channels/challenges" link="Go to Challenges">This challenge could not be found. It may have been deleted.</PageMessage>;

  const timezone = countryOf(station)?.timezone || zoneOf(stationId);
  const questions = challenge.questions ?? [];
  const entries: Entry[] = board?.data?.leaderboard ?? [];
  const boardTotal: number = board?.data?.meta?.total ?? entries.length;
  const winners = challenge.numberOfWinners || 1;
  const finished = challenge.status === "completed";
  const canCancel = isTop && !finished && challenge.status !== "cancelled";

  const cancel = async () => {
    try {
      await cancelChallenge(id).unwrap();
      toast.success("Challenge cancelled. Entry credits were refunded.");
      setCancelling(false);
    } catch (err) {
      toast.error(apiMessage(err, "The challenge could not be cancelled. Please try again."));
    }
  };

  return (
    <>
      {isTop && (
        <PageTools>
          {canCancel && <GhostAction onClick={() => setCancelling(true)} className="text-danger-ink"><Ban size={17} />Cancel challenge</GhostAction>}
          <PrimaryAction href={`/channels/challenges/${id}/edit`} icon={<Pencil size={17} />}>Edit</PrimaryAction>
        </PageTools>
      )}

      <div className="space-y-4">
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Panel title={challenge.title} action={<StatusCell status={challenge.status || "draft"} />}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {challenge.coverImage && <img src={resolveUrl(challenge.coverImage)} alt="Challenge banner" className="mb-4 aspect-[16/9] w-full rounded-lg border border-border object-cover" />}
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{challenge.description}</p>
            {challenge.instructions && (
              <>
                <h3 className="mt-4 text-[13px] font-semibold">Instructions for listeners</h3>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{challenge.instructions}</p>
              </>
            )}
            {challenge.collectionInstructions && (
              <>
                <h3 className="mt-4 text-[13px] font-semibold">How to collect the prize</h3>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{challenge.collectionInstructions}</p>
              </>
            )}
          </Panel>
          <Panel title="Details">
            <div className="-mt-3.5">
              <DetailRow label="Channel">{station?.name || "—"}</DetailRow>
              <DetailRow label="Type">{typeLabel(challenge.type)}</DetailRow>
              <DetailRow label="Starts">{tableDate(startOf(challenge), timezone)}</DetailRow>
              <DetailRow label="Ends">{tableDate(endOf(challenge), timezone)}</DetailRow>
              <DetailRow label="Time zone">{timezone}</DetailRow>
              <DetailRow label="Participants">{count(challenge.totalParticipants ?? 0)}</DetailRow>
              <DetailRow label="Prize">{prizeText(challenge)}</DetailRow>
              <DetailRow label="Winners">{winners}</DetailRow>
              <DetailRow label="Entry">{entryCost(challenge)}</DetailRow>
              {challenge.sponsorName && <DetailRow label="Sponsor">{challenge.sponsorName}</DetailRow>}
            </div>
          </Panel>
        </div>

        <Panel title="Participants" action={<span className="text-[13px] text-muted-foreground">Best score first, then fastest</span>}>
          <TableWrap boxed>
            <table className="min-w-[760px]">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Participant</th>
                  <th>MSISDN</th>
                  <th>Score</th>
                  <th>Time</th>
                  <th>Result</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e, i) => {
                  const rank = (page - 1) * PER_PAGE + i + 1;
                  return (
                    <tr key={e._id ?? i}>
                      <td>{rank}</td>
                      <td>{e.user?.fullName || "User"}</td>
                      <td className="whitespace-nowrap">{e.user?.phone || e.user?.msisdn || "—"}</td>
                      <td className="whitespace-nowrap">{e.score ?? 0} of {questions.length}</td>
                      <td>{e.timeTaken ?? 0}s</td>
                      <td>{rank > winners ? "Participant" : finished ? <ToneBadge tone="ok">Winner</ToneBadge> : <ToneBadge tone="info">Leading</ToneBadge>}</td>
                      <td>
                        <span className="inline-flex gap-1">
                          <button type="button" onClick={() => setViewing(e)} className={LINK_BUTTON}>Answers</button>
                          {isTop && e.user?._id && <Link href={`/crm/${e.user._id}`} className={LINK_BUTTON} title="Open CRM profile">CRM</Link>}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {!entries.length && <EmptyRow colSpan={7}>{boardLoading ? "Loading participants…" : boardFailed ? "Participants could not be loaded. Please try again." : "Nobody has taken part yet."}</EmptyRow>}
              </tbody>
            </table>
          </TableWrap>
          {boardTotal > PER_PAGE && <TablePagination pg={page} totalPages={Math.ceil(boardTotal / PER_PAGE)} totalItems={boardTotal} itemLabel="participants" setPg={setPage} shown={entries.length} />}
        </Panel>

        <Panel title={`Questions (${questions.length})`} action={<span className="text-[13px] text-muted-foreground">Listeners must answer all of them</span>}>
          {!questions.length && <p className="text-sm text-muted-foreground">This challenge has no questions.</p>}
          <ol className="grid gap-4 lg:grid-cols-2">
            {questions.map((q, i) => (
              <li key={i} className="rounded-lg border border-border p-4 text-[13px]">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <p className="font-semibold">{i + 1}. {q.text}</p>
                  {typeof q.timeLimit === "number" && <span className="shrink-0 text-muted-foreground">{q.timeLimit}s</span>}
                </div>
                <ul className="space-y-1.5">
                  {(q.options ?? []).map((o, j) => (
                    <li key={j} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
                      <span>{String.fromCharCode(65 + j)}. {o.label}</span>
                      {o.isCorrect && <ToneBadge tone="ok">Correct</ToneBadge>}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      {cancelling && (
        <ConfirmDialog title="Cancel challenge" confirm="Cancel challenge" loading={isCancelling} onConfirm={cancel} onClose={() => setCancelling(false)}>
          <p className="font-medium">{challenge.title}</p>
          <p className="mt-2 text-muted-foreground">The challenge stops for everyone and entry credits are refunded. This can&apos;t be undone.</p>
        </ConfirmDialog>
      )}
      {viewing && <AnswersDialog entry={viewing} questions={questions} timezone={timezone} crmLink={isTop} onClose={() => setViewing(null)} />}
    </>
  );
}
