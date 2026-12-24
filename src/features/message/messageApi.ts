import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQuery } from "@/features/api/baseApi";

/**
 * Which conversation is meant. Staff see masked numbers and two listeners can share a mask, so always send
 * the `threadId` that comes with every thread and message. `msisdn` alone only works while exactly one
 * listener fits it; otherwise the server answers 409 instead of guessing.
 */
export interface ThreadRef {
  stationId?: string | null;
  threadId?: string | null;
  msisdn?: string | null;
}

export const messageApi = createApi({
  refetchOnReconnect: true,
  reducerPath: "messageApi",
  baseQuery,
  tagTypes: ["Message", "Thread", "Pending"],
  endpoints: (builder) => ({
    getThreads: builder.query({
      query: ({ stationId, showId, todayOnly, page = 1, limit = 20 }: {
        stationId?: string;
        showId?: string;
        todayOnly?: boolean;
        page?: number;
        limit?: number;
      }) => {
        const params = new URLSearchParams();
        if (stationId) params.set("stationId", stationId);
        if (showId) params.set("showId", showId);
        if (todayOnly !== undefined) params.set("todayOnly", String(todayOnly));
        params.set("page", String(page));
        params.set("limit", String(limit));
        return `/message/threads?${params.toString()}`;
      },
      providesTags: ["Thread"],
    }),

    getThread: builder.query({
      query: ({ stationId, threadId, msisdn, page = 1, limit = 50 }: ThreadRef & { page?: number; limit?: number }) => {
        const params = new URLSearchParams();
        params.set("stationId", stationId ?? "");
        if (threadId) params.set("threadId", threadId);
        else params.set("msisdn", msisdn ?? "");
        params.set("page", String(page));
        params.set("limit", String(limit));
        // Page 1 is the newest messages. The server still answers each page oldest first.
        params.set("order", "desc");
        return `/message/thread?${params.toString()}`;
      },
      // One cache entry per conversation: two listeners with the same mask must never share one
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        const { stationId, threadId, msisdn, page = 1, limit = 50 } = queryArgs;
        return `${endpointName}(${stationId}|${threadId || msisdn}|${page}|${limit})`;
      },
      providesTags: ["Message", "Thread"],
    }),

    sendReply: builder.mutation({
      query: ({ stationId, threadId, msisdn, content, templateUsed }: ThreadRef & { content?: string; templateUsed?: string }) => ({
        url: "/message/reply",
        method: "POST",
        body: { stationId, ...(threadId ? { threadId } : { msisdn }), content, templateUsed },
      }),
      invalidatesTags: ["Message", "Thread"],
    }),

    getPendingMessages: builder.query({
      query: ({ stationId, page = 1, limit = 50, search, type, timeRange }: {
        stationId?: string;
        page?: number;
        limit?: number;
        search?: string;
        type?: string;
        timeRange?: string;
      } = {}) => {
        const params = new URLSearchParams();
        if (stationId) params.set("stationId", stationId);
        params.set("page", String(page));
        params.set("limit", String(limit));
        if (search) params.set("search", search);
        if (type && type !== "all") params.set("type", type);
        if (timeRange && timeRange !== "all") params.set("timeRange", timeRange);
        return `/message/pending?${params.toString()}`;
      },
      providesTags: ["Pending"],
    }),

    approveMessage: builder.mutation({
      query: (id) => ({
        url: `/message/${id}/approve`,
        method: "PATCH",
      }),
      invalidatesTags: ["Pending", "Message", "Thread"],
    }),

    rejectMessage: builder.mutation({
      query: ({ id, rejectionReason }) => ({
        url: `/message/${id}/reject`,
        method: "PATCH",
        body: { rejectionReason },
      }),
      invalidatesTags: ["Pending", "Message", "Thread"],
    }),

    sendToOutput: builder.mutation({
      query: (id) => ({
        url: `/message/${id}/send-to-output`,
        method: "PATCH",
      }),
      invalidatesTags: ["Pending", "Message", "Thread"],
    }),

    getMessageById: builder.query({
      query: (id) => `/message/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Message", id }],
    }),

    searchMessages: builder.query({
      query: ({ q, stationId, page = 1, limit = 20 }) => {
        const params = new URLSearchParams();
        if (q) params.set("q", q);
        if (stationId) params.set("stationId", stationId);
        params.set("page", String(page));
        params.set("limit", String(limit));
        return `/message/search?${params.toString()}`;
      },
      providesTags: ["Message"],
    }),

    exportMessages: builder.query({
      query: ({ format = "csv", ...filters }: { stationId?: string; country?: string; show?: string; status?: string; search?: string; format?: string }) => {
        const params = new URLSearchParams({ format });
        for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
        return {
          url: `/message/export?${params.toString()}`,
          responseHandler: (response) => response.text(),
        };
      },
    }),

    getMessages: builder.query({
      query: (params?: {
        stationId?: string;
        country?: string;
        show?: string;
        status?: string;
        search?: string;
        page?: number;
        limit?: number;
      }) => {
        const searchParams = new URLSearchParams();
        if (params?.stationId) searchParams.set("stationId", params.stationId);
        if (params?.country) searchParams.set("country", params.country);
        if (params?.show) searchParams.set("show", params.show);
        if (params?.status) searchParams.set("status", params.status);
        if (params?.search) searchParams.set("search", params.search);
        searchParams.set("page", String(params?.page || 1));
        searchParams.set("limit", String(params?.limit || 20));
        return `/message/list?${searchParams.toString()}`;
      },
      providesTags: ["Message"],
    }),
  }),
});

export const {
  useGetThreadsQuery,
  useGetThreadQuery,
  useSendReplyMutation,
  useGetPendingMessagesQuery,
  useApproveMessageMutation,
  useRejectMessageMutation,
  useSendToOutputMutation,
  useGetMessageByIdQuery,
  useSearchMessagesQuery,
  useLazyExportMessagesQuery,
  useGetMessagesQuery,
} = messageApi;
