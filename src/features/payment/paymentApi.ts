import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQuery } from "@/features/api/baseApi";

export interface CreditPackageAdmin {
  id: string;
  label: string;
  amountUgx: number;
  credits: number;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreditPackageInput {
  label: string;
  amountUgx: number;
  credits: number;
  isActive?: boolean;
  sortOrder?: number;
}

export interface PayoutLimits {
  /** Maximum prize for one winner (UGX). Applies to mobile money and airtime prizes. */
  maxPerWinnerUgx: number;
  /** Maximum total of automated prizes (mobile money + airtime) per day, Uganda time (UGX). 0 = no limit. */
  dailyLimitUgx: number;
}

export type MobileMoneyOperator = "MTN" | "Airtel";
export type PaymentGroup = "successful" | "pending" | "failed";

export interface MobileMoneyPayment {
  _id: string;
  transactionId: string;
  /** Number entered for the payment. Can differ from the login number. */
  phoneNumber: string;
  operator: MobileMoneyOperator | null;
  operatorSource: "confirmed" | "prefix" | "unknown";
  operatorConflict: boolean;
  prefixOperator: string | null;
  confirmedOperator: MobileMoneyOperator | null;
  amount: number;
  currency: string;
  credits: number;
  status: PaymentGroup;
  failureReason: string | null;
  provider: "payleo" | "airtel";
  providerReference: string | null;
  payerName: string | null;
  /** Super admin only */
  loginPhone?: string | null;
  country: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface MobileMoneyParams {
  status?: PaymentGroup;
  conflict?: true;
  operator?: string;
  country?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export interface MobileMoneyResponse {
  data: MobileMoneyPayment[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPage: number;
    amount: number;
    counts: { successful: number; pending: number; failed: number; conflicts: number };
  };
}

export const paymentApi = createApi({
  refetchOnReconnect: true,
  reducerPath: "paymentApi",
  baseQuery,
  tagTypes: ["CreditPackage", "PayoutLimits"],
  endpoints: (builder) => ({
    getMobileMoneyPayments: builder.query<MobileMoneyResponse, MobileMoneyParams>({
      query: (params) => ({ url: "/payment/admin/transactions", params }),
    }),
    getCreditPackages: builder.query<{ success: boolean; data: CreditPackageAdmin[] }, void>({
      query: () => "/payment/admin/packages",
      providesTags: ["CreditPackage"],
    }),
    createCreditPackage: builder.mutation<{ success: boolean; data: CreditPackageAdmin }, CreditPackageInput>({
      query: (body) => ({ url: "/payment/admin/packages", method: "POST", body }),
      invalidatesTags: ["CreditPackage"],
    }),
    updateCreditPackage: builder.mutation<
      { success: boolean; data: CreditPackageAdmin },
      { id: string; patch: Partial<CreditPackageInput> }
    >({
      query: ({ id, patch }) => ({ url: `/payment/admin/packages/${id}`, method: "PATCH", body: patch }),
      invalidatesTags: ["CreditPackage"],
    }),
    getPayoutLimits: builder.query<{ success: boolean; data: PayoutLimits }, void>({
      query: () => "/payment/admin/payout-limits",
      providesTags: ["PayoutLimits"],
    }),
    updatePayoutLimits: builder.mutation<{ success: boolean; data: PayoutLimits }, Partial<PayoutLimits>>({
      query: (body) => ({ url: "/payment/admin/payout-limits", method: "PATCH", body }),
      invalidatesTags: ["PayoutLimits"],
    }),
  }),
});

export const {
  useGetMobileMoneyPaymentsQuery,
  useLazyGetMobileMoneyPaymentsQuery,
  useGetCreditPackagesQuery,
  useCreateCreditPackageMutation,
  useUpdateCreditPackageMutation,
  useGetPayoutLimitsQuery,
  useUpdatePayoutLimitsMutation,
} = paymentApi;
