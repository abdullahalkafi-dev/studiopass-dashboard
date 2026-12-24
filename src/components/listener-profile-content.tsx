"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { History } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/shared/section-header";
import { ImageModal } from "@/components/shared/image-modal";
import { TablePagination } from "@/components/shared/table-pagination";
import { PageHeading } from "@/components/va/page-frame";
import { DetailRow, DialogCancel, DialogConfirm, Field, RequiredNote, TextArea, TextInput, VaDialog } from "@/components/va/dialog";
import { ButtonTabs, EmptyRow, Panel, StateBadge, TableWrap, ToneBadge, type TabItem } from "@/components/va/pieces";
import { GhostAction } from "@/components/va/toolbar";
import { ListenerActivity } from "@/components/interaction-history-content";
import { initialsOf } from "@/components/crm-content";
import { statementTone } from "@/components/listener-statement-content";
import { useRole } from "@/contexts/role-context";
import { useAppSelector } from "@/store/hooks";
import { useGetListenerByIdQuery, useGetListenerVotesQuery } from "@/features/crm/crmApi";
import { useAddCreditsMutation, useDeductCreditsMutation, useGetBalanceQuery, useGetTransactionsQuery } from "@/features/credit/creditApi";
import { useTimezone } from "@/hooks/use-timezone";
import { useChannelType } from "@/hooks/use-channel-type";
import { resolveUrl } from "@/lib/utils";
import { count, money, tableDate } from "@/utils/table-format";

const PER_PAGE = 10;

interface Vote {
  id?: string;
  createdAt?: string;
  pollTitle?: string;
  categoryName?: string;
  nomineeName?: string;
  creditCost?: number;
}

interface Transaction {
  _id: string;
  createdAt?: string;
  type: string;
  amount?: number;
  previousBalance?: number;
  newBalance?: number;
  reason?: string;
  adminName?: string;
  adminRole?: string;
  grantedBy?: unknown;
  status?: string;
}

const ENTRY: Record<string, string> = {
  purchase: "Purchase",
  admin_grant: "Admin grant",
  admin_deduction: "Admin deduction",
  message_deduction: "Message sent",
  call_deduction: "Call placed",
  call_refund: "Call refund",
  challenge_deduction: "Challenge entry",
  challenge_refund: "Challenge refund",
  challenge_reward: "Challenge reward",
  poll_deduction: "Poll vote",
  poll_refund: "Poll refund",
};
const ADDS = new Set(["purchase", "admin_grant", "call_refund", "challenge_refund", "challenge_reward", "poll_refund"]);

const change = (t: Transaction) => `${ADDS.has(t.type) ? "+" : "−"}${count(Math.abs(t.amount ?? 0))}`;
const actor = (t: Transaction) => {
  if (t.adminName) return t.adminRole ? `${t.adminName} (${t.adminRole.replace(/_/g, " ")})` : t.adminName;
  if (t.adminRole) return t.adminRole.replace(/_/g, " ");
  return t.grantedBy ? "Admin" : "—";
};

function CreditHistory({ userId, timezone }: { userId: string; timezone: string }) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError } = useGetTransactionsQuery({ userId, page, limit: PER_PAGE });
  const rows: Transaction[] = data?.data ?? [];
  const total: number = data?.meta?.total ?? rows.length;
  return (
    <>
      <TableWrap boxed>
        <table className="min-w-[760px]">
          <thead>
            <tr>
              <th>S/N</th>
              <th>Date</th>
              <th>Entry</th>
              <th>Credits</th>
              <th>Balance</th>
              <th>Note</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => {
              const status = t.status ? t.status.charAt(0).toUpperCase() + t.status.slice(1) : "Completed";
              return (
                <tr key={t._id}>
                  <td>{(page - 1) * PER_PAGE + i + 1}</td>
                  <td className="whitespace-nowrap">{tableDate(t.createdAt, timezone)}</td>
                  <td className="whitespace-nowrap">{ENTRY[t.type] ?? t.type}</td>
                  <td className="whitespace-nowrap">{change(t)}</td>
                  <td className="whitespace-nowrap">{t.previousBalance !== undefined && t.newBalance !== undefined ? `${count(t.previousBalance)} → ${count(t.newBalance)}` : "—"}</td>
                  <td className="max-w-[260px] [overflow-wrap:anywhere]">{t.reason || "—"}</td>
                  <td><ToneBadge tone={status === "Completed" ? "ok" : statementTone(status)}>{status}</ToneBadge></td>
                </tr>
              );
            })}
            {!rows.length && (
              <EmptyRow colSpan={7}>{isLoading ? "Loading credit history…" : isError ? "The credit history could not be loaded." : "No transactions recorded yet."}</EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      {total > 0 && <TablePagination pg={page} totalPages={data?.meta?.totalPage ?? 1} totalItems={total} itemLabel="transactions" setPg={setPage} shown={rows.length} />}
    </>
  );
}

/** Manual changes made by staff: who, why and by how much. */
function AuditTrail({ userId, timezone }: { userId: string; timezone: string }) {
  const grants = useGetTransactionsQuery({ userId, type: "admin_grant", limit: 100 });
  const deductions = useGetTransactionsQuery({ userId, type: "admin_deduction", limit: 100 });
  const rows: Transaction[] = [...(grants.data?.data ?? []), ...(deductions.data?.data ?? [])].sort((a: Transaction, b: Transaction) =>
    (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
  );
  const loading = grants.isLoading || deductions.isLoading;
  const failed = grants.isError || deductions.isError;
  return (
    <TableWrap boxed>
      <table className="min-w-[640px]">
        <thead>
          <tr>
            <th>S/N</th>
            <th>Time</th>
            <th>By</th>
            <th>Reason</th>
            <th>Change</th>
            <th>Balance</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t, i) => (
            <tr key={t._id}>
              <td>{i + 1}</td>
              <td className="whitespace-nowrap">{tableDate(t.createdAt, timezone)}</td>
              <td className="capitalize">{actor(t)}</td>
              <td className="max-w-[300px] [overflow-wrap:anywhere]">{t.reason || "—"}</td>
              <td className="whitespace-nowrap">{change(t)}</td>
              <td className="whitespace-nowrap">{t.previousBalance !== undefined && t.newBalance !== undefined ? `${count(t.previousBalance)} → ${count(t.newBalance)}` : "—"}</td>
            </tr>
          ))}
          {!rows.length && (
            <EmptyRow colSpan={6}>{loading ? "Loading audit trail…" : failed ? "The audit trail could not be loaded." : "No manual credit changes yet."}</EmptyRow>
          )}
        </tbody>
      </table>
    </TableWrap>
  );
}

function PollVotes({ votes, loading, timezone }: { votes: Vote[]; loading: boolean; timezone: string }) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(votes.length / PER_PAGE));
  const shown = votes.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  return (
    <>
      <TableWrap boxed>
        <table className="min-w-[650px]">
          <thead>
            <tr>
              <th>S/N</th>
              <th>Voted at</th>
              <th>Poll title</th>
              <th>Category</th>
              <th>Nominee</th>
              <th>Credit cost</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((v, i) => (
              <tr key={v.id ?? i}>
                <td>{(page - 1) * PER_PAGE + i + 1}</td>
                <td className="whitespace-nowrap">{tableDate(v.createdAt, timezone)}</td>
                <td>{v.pollTitle || "—"}</td>
                <td>{v.categoryName || "—"}</td>
                <td>{v.nomineeName || "—"}</td>
                <td className="whitespace-nowrap">{v.creditCost && v.creditCost > 0 ? `${v.creditCost} credits` : "Free"}</td>
              </tr>
            ))}
            {!shown.length && <EmptyRow colSpan={6}>{loading ? "Loading votes…" : "No channel poll votes recorded yet."}</EmptyRow>}
          </tbody>
        </table>
      </TableWrap>
      {votes.length > 0 && <TablePagination pg={page} totalPages={pages} totalItems={votes.length} itemLabel="votes" setPg={setPage} shown={shown.length} />}
    </>
  );
}

function CreditDialog({ userId, mode, balance, onDone, onClose }: { userId: string; mode: "add" | "deduct"; balance: number; onDone: () => void; onClose: () => void }) {
  const [addCredits, adding] = useAddCreditsMutation();
  const [deductCredits, deducting] = useDeductCreditsMutation();
  const [amountText, setAmountText] = useState("");
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState("");
  const deduct = mode === "deduct";
  const amount = /^\d+$/.test(amountText.trim()) ? Number(amountText) : 0;
  const over = deduct && amount > balance;
  const amountError = over
    ? `This is more than the balance. The most you can deduct is ${count(balance)}.`
    : tried && amount <= 0
      ? "Enter a whole number above zero."
      : "";
  const reasonError = tried && deduct && reason.trim().length < 3 ? "Give a reason of at least 3 characters." : "";
  const busy = adding.isLoading || deducting.isLoading;

  const submit = async () => {
    setTried(true);
    setFailure("");
    if (amount <= 0 || over || (deduct && reason.trim().length < 3)) return;
    try {
      if (deduct) await deductCredits({ userId, amount, reason: reason.trim() }).unwrap();
      else await addCredits({ userId, amount, isFree: true, reason: reason.trim() || undefined }).unwrap();
      toast.success(`${amount} credits ${deduct ? "deducted" : "added"}.`);
      onDone();
    } catch (err) {
      setFailure((err as { data?: { message?: string } })?.data?.message || `The credits were not ${deduct ? "deducted" : "added"}. Please try again.`);
    }
  };

  return (
    <VaDialog
      title={deduct ? "Deduct credits" : "Add free credits"}
      size="sm"
      onClose={onClose}
      note={deduct ? "This cannot be undone. It is recorded in the audit trail." : "The credits are added to the listener's balance and recorded in the audit trail."}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      footer={
        <>
          <DialogCancel onClick={onClose} disabled={busy} />
          <DialogConfirm type="submit" tone={deduct ? "danger" : "primary"} loading={busy} disabled={over}>
            {deduct ? "Deduct credits" : "Add credits"}
          </DialogConfirm>
        </>
      }
    >
      <RequiredNote />
      <DetailRow label="Available credits">{count(balance)}</DetailRow>
      <Field label="Credits" required error={amountError || undefined}>
        <TextInput data-autofocus type="number" inputMode="numeric" min={1} max={deduct ? balance : undefined} value={amountText} aria-invalid={!!amountError} onChange={(e) => setAmountText(e.target.value)} />
      </Field>
      <Field label="Reason" required={deduct} error={reasonError || undefined}>
        <TextArea rows={2} value={reason} aria-invalid={!!reasonError} onChange={(e) => setReason(e.target.value)} />
      </Field>
      {amount > 0 && !over && <DetailRow label="Balance after">{count(deduct ? balance - amount : balance + amount)}</DetailRow>}
      {failure && <p role="alert" className="text-sm text-danger-ink">{failure}</p>}
    </VaDialog>
  );
}

type Tab = "activity" | "history" | "audit";

export default function ListenerProfileContent({ id }: { id: string }) {
  const timezone = useTimezone();
  const { isPollChannel } = useChannelType();
  const role = useRole();
  const authUser = useAppSelector((state) => state.auth.user) as { partnerId?: { country?: { _id?: string } | string }; countryId?: string } | null;

  const isSuperAdmin = role === "super_admin";
  const isPartnerAdmin = role === "partner_admin";
  const isStationAdmin = role === "station_admin";
  // Station admins never see or request a listener's credit
  const canViewCredit = isSuperAdmin || isPartnerAdmin || role === "customer_care";

  const { data, isLoading, refetch } = useGetListenerByIdQuery(id);
  const listener = data?.data;

  const country = typeof authUser?.partnerId === "object" ? authUser.partnerId.country : undefined;
  const partnerCountryId = typeof authUser?.partnerId === "object" ? (typeof country === "object" ? country?._id : country) : authUser?.countryId;
  const isCountryMatch = !partnerCountryId || !listener?.countryId || partnerCountryId === String(listener.countryId);
  const canManageCredits = isSuperAdmin || (isPartnerAdmin && isCountryMatch);

  const { data: votesData, isLoading: votesLoading } = useGetListenerVotesQuery(id, { skip: !isPollChannel });
  const votes: Vote[] = votesData?.data ?? [];

  const { data: balanceData } = useGetBalanceQuery(id, { skip: !canViewCredit });
  const balance: number = canViewCredit ? (balanceData?.data?.balance ?? listener?.balance ?? listener?.creditBalance ?? 0) : 0;

  const [tab, setTab] = useState<Tab>("activity");
  const [credit, setCredit] = useState<"add" | "deduct" | null>(null);
  const [viewerImage, setViewerImage] = useState<string | null>(null);

  if (isLoading || !listener) {
    return <p className="py-11 text-center text-sm text-muted-foreground">{isLoading ? "Loading profile…" : "Listener not found."}</p>;
  }

  const name: string = listener.fullName || "Unnamed listener";
  const tabs: TabItem<Tab>[] = [
    { id: "activity", label: "Activity" },
    ...(isStationAdmin ? [] : ([{ id: "history", label: "Credit history" }, { id: "audit", label: "Audit trail" }] as TabItem<Tab>[])),
  ];
  const facts: [string, ReactNode][] = [
    ...(canViewCredit ? ([["Available credits", count(balance)]] as [string, ReactNode][]) : []),
    isPollChannel ? ["Total votes", count(listener.totalVotes ?? votes.length)] : ["Total messages", count(listener.totalMessages ?? 0)],
    ["Total calls", count(listener.totalCalls ?? 0)],
    ["Total spend", money(listener.totalSpend ?? 0, listener.currency || "UGX")],
    ["Last activity", tableDate(listener.updatedAt, timezone)],
    ["Registered", tableDate(listener.createdAt, timezone)],
    ["Email", listener.email || "—"],
    ["Listener ID", listener.id || listener._id],
  ];

  return (
    <>
      <PageHeading
        title="Listener profile"
        crumbs={[{ label: "Home", href: "/" }, { label: "CRM", href: "/crm" }, { label: listener.fullName || listener.phone || "Listener" }]}
      />

      <Panel className="mb-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            {listener.avatar ? (
              <button type="button" aria-label="View picture" className="rounded-full" onClick={() => setViewerImage(resolveUrl(listener.avatar) || null)}>
                <Avatar src={listener.avatar} initials={initialsOf(listener.fullName)} size="lg" />
              </button>
            ) : (
              <Avatar initials={initialsOf(listener.fullName)} size="lg" />
            )}
            <div className="min-w-0">
              <h2 className="text-xl font-semibold leading-[30px] tracking-[-0.25px] [overflow-wrap:anywhere]">{name}</h2>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span>
                  {[listener.phone || "No phone", listener.operator, listener.countryName].filter(Boolean).join(" · ")}
                </span>
                <StateBadge on={!listener.isBlocked}>{listener.isBlocked ? "Inactive" : "Active"}</StateBadge>
              </p>
            </div>
          </div>
          {canManageCredits && (
            <div className="flex flex-wrap gap-2.5">
              <GhostAction onClick={() => setCredit("add")}>Add free credits</GhostAction>
              <GhostAction onClick={() => setCredit("deduct")} className="text-danger-ink">Deduct credits</GhostAction>
            </div>
          )}
        </div>
        <div className="mt-3 grid gap-x-10 sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <DetailRow key={label} label={label}>{value}</DetailRow>
          ))}
        </div>
      </Panel>

      <div className="flex flex-wrap items-start justify-between gap-x-3">
        <ButtonTabs<Tab> label="Listener records" value={tab} onChange={setTab} items={tabs} />
        {tab === "activity" && !isPollChannel && (
          <Link href={`/crm/${id}/interactions`} className="mb-4 inline-flex h-[39px] items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm hover:bg-tint">
            <History size={18} />
            Interaction history
          </Link>
        )}
      </div>

      {tab === "activity" && (isPollChannel ? <PollVotes votes={votes} loading={votesLoading} timezone={timezone} /> : <ListenerActivity userId={id} />)}
      {tab === "history" && !isStationAdmin && <CreditHistory userId={id} timezone={timezone} />}
      {tab === "audit" && !isStationAdmin && <AuditTrail userId={id} timezone={timezone} />}

      {credit && (
        <CreditDialog
          userId={id}
          mode={credit}
          balance={balance}
          onClose={() => setCredit(null)}
          onDone={() => {
            refetch();
            setCredit(null);
          }}
        />
      )}
      <ImageModal src={viewerImage} onClose={() => setViewerImage(null)} />
    </>
  );
}
