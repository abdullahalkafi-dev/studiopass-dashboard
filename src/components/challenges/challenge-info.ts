import type { StationRef } from "@/components/campaigns/shared";
import { money } from "@/utils/table-format";

export interface ChallengeQuestion {
  text: string;
  timeLimit?: number;
  options: { label: string; isCorrect?: boolean }[];
}

export interface Challenge {
  _id: string;
  id?: string;
  title: string;
  type: string;
  description?: string;
  instructions?: string;
  station?: string | StationRef;
  status: string;
  startDate?: string;
  startTime?: string;
  startsAt?: string;
  endDate?: string;
  endTime?: string;
  endsAt?: string;
  questions?: ChallengeQuestion[];
  billingMode?: string;
  creditCost?: number;
  totalParticipants?: number;
  prizeTypeKey?: string;
  prizeLabel?: string;
  prizeValue?: string;
  rewardText?: string;
  currency?: string;
  numberOfWinners?: number;
  sponsorName?: string;
  collectionInstructions?: string;
  coverImage?: string | null;
}

export const CHALLENGE_TYPES = [["quiz", "Quiz"], ["fastest_answer", "Fastest correct answer"], ["question_of_day", "Question of the day"]] as const;
export const CHALLENGE_STATES = [["draft", "Draft"], ["scheduled", "Scheduled"], ["active", "Active"], ["completed", "Completed"], ["cancelled", "Cancelled"]] as const;

export const typeLabel = (type: string) => CHALLENGE_TYPES.find(([id]) => id === type)?.[1] ?? type;
export const isMoneyPrize = (key?: string) => key === "mobile_money" || key === "airtime";
export const startOf = (c: Challenge) => c.startsAt || c.startDate;
export const endOf = (c: Challenge) => c.endsAt || c.endDate;
export const entryCost = (c: Challenge) => (c.billingMode === "credits" ? `${c.creditCost || 1} credit${(c.creditCost || 1) === 1 ? "" : "s"}` : "Free");

/** "Mobile Money: UGX 20,000", "Gift: Quiz Arena hoodie" */
export function prizeText(c: Challenge): string {
  if (!c.prizeLabel) return c.rewardText || "—";
  if (!c.prizeValue) return c.prizeLabel;
  const amount = Number(c.prizeValue);
  if (Number.isFinite(amount) && isMoneyPrize(c.prizeTypeKey)) return `${c.prizeLabel}: ${money(amount, c.currency || "UGX")}`;
  return `${c.prizeLabel}: ${c.prizeValue}`;
}
