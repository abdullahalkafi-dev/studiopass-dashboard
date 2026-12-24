import type { MobileMoneyOperator } from "@/features/payment/paymentApi";

const MARK: Record<MobileMoneyOperator, { bg: string; ink: string; text: string }> = {
  MTN: { bg: "#ffcb05", ink: "#10233f", text: "MTN" },
  Airtel: { bg: "#e4101f", ink: "#ffffff", text: "airtel" },
};

/** Small coloured tile that tells the two mobile money networks apart. The name is always written next to it. */
export function OperatorMark({ operator }: { operator: MobileMoneyOperator }) {
  const { bg, ink, text } = MARK[operator];
  return (
    <svg aria-hidden="true" viewBox="0 0 44 24" className="h-6 w-11 shrink-0">
      <rect width="44" height="24" rx="6" fill={bg} />
      {operator === "MTN" && <ellipse cx="22" cy="12" rx="17" ry="8" fill="none" stroke={ink} strokeWidth="1.4" />}
      <text x="22" y="12" dy="0.35em" textAnchor="middle" fill={ink} fontSize={operator === "MTN" ? 10 : 12} fontWeight="700" letterSpacing={operator === "MTN" ? 0 : -0.3}>
        {text}
      </text>
    </svg>
  );
}
