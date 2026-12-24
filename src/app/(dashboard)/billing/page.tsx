"use client";

import { useState } from "react";
import { CountryPricesPanel } from "@/components/billing/country-prices-panel";
import { CreditPackagesPanel } from "@/components/billing/credit-packages-panel";
import { CreditTransactionsPanel } from "@/components/billing/credit-transactions-panel";
import { PayoutLimitsPanel } from "@/components/billing/payout-limits-panel";
import { ButtonTabs } from "@/components/va/pieces";

type Tab = "packages" | "transactions" | "prices" | "limits";

export default function BillingPage() {
  const [tab, setTab] = useState<Tab>("packages");
  return (
    <>
      <ButtonTabs<Tab>
        items={[
          { id: "packages", label: "Credit packages" },
          { id: "transactions", label: "Transactions" },
          { id: "prices", label: "Country prices" },
          { id: "limits", label: "Payout limits" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "packages" && <CreditPackagesPanel />}
      {tab === "transactions" && <CreditTransactionsPanel />}
      {tab === "prices" && <CountryPricesPanel />}
      {tab === "limits" && <PayoutLimitsPanel />}
    </>
  );
}
