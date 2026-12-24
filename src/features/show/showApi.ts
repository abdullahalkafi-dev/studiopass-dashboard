import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQuery } from "@/features/api/baseApi";

export interface ShowResponse {
  id: string;
  name: string;
  description?: string;
  station: { id: string; name: string; stationCode: string; category: string };
  presenter: { id: string; fullName: string; avatar?: string } | null;
  days: string[];
  startTime: string;
  endTime: string;
  status: "Active" | "Scheduled" | "Inactive";
  isActive: boolean;
  createdAt: string;
}

export interface MyShowItem {
  id: string;
  name: string;
  description?: string;
  station: { id: string; name: string; stationCode: string };
  presenter: { id: string; fullName: string } | null;
  days: string[];
  startTime: string;
  endTime: string;
  status: "Active" | "Scheduled" | "Inactive";
  timezone: string;
  timeRemainingMinutes?: number;
  nextStartTime?: { minutesUntil: number; nextDay: string };
}

export interface MyShowsResponse {
  assigned: boolean;
  currentShow: MyShowItem | null;
  nextShow: MyShowItem | null;
  allShows: MyShowItem[];
}

export const showApi = createApi({
  refetchOnReconnect: true,
  reducerPath: "showApi",
  baseQuery,
  tagTypes: ["Show", "LiveStats"],
  endpoints: (builder) => ({
    getShows: builder.query({
      query: (params?: { station?: string; search?: string; status?: string; stationName?: string; presenterName?: string; page?: number; limit?: number }) => {
        const searchParams = new URLSearchParams();
        if (params?.station) searchParams.set("station", params.station);
        if (params?.search) searchParams.set("search", params.search);
        if (params?.status) searchParams.set("status", params.status);
        if (params?.stationName) searchParams.set("stationName", params.stationName);
        if (params?.presenterName) searchParams.set("presenterName", params.presenterName);
        if (params?.page) searchParams.set("page", String(params.page));
        if (params?.limit) searchParams.set("limit", String(params.limit));
        const qs = searchParams.toString();
        return `/show${qs ? `?${qs}` : ""}`;
      },
      providesTags: ["Show"],
    }),
    /** Every show the signed-in person may see. The list endpoint gives at most 100 at a time. */
    getEveryShow: builder.query<ShowResponse[], { station?: string }>({
      queryFn: async ({ station }, _api, _extra, fetchPage) => {
        const all: ShowResponse[] = [];
        for (let page = 1; page <= 50; page++) {
          const res = await fetchPage(`/show?limit=100&page=${page}${station ? `&station=${station}` : ""}`);
          if (res.error) return { error: res.error };
          const body = res.data as { data?: ShowResponse[]; meta?: { totalPage?: number } };
          all.push(...(body.data ?? []));
          if (page >= (body.meta?.totalPage ?? 1)) break;
        }
        return { data: all };
      },
      providesTags: ["Show"],
    }),
    getShowsByStation: builder.query({
      query: (stationId: string) => `/show?station=${stationId}`,
      providesTags: ["Show"],
    }),
    getShowById: builder.query({
      query: (id: string) => `/show/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Show", id }],
    }),
    createShow: builder.mutation({
      query: (body: {
        name: string;
        stationId: string;
        presenterId?: string;
        startTime: string;
        endTime: string;
        days: string[];
        description?: string;
      }) => ({
        url: "/show",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Show"],
    }),
    getActiveShow: builder.query({
      query: (stationId: string) => `/show/active/${stationId}`,
      providesTags: ["Show"],
    }),
    getLiveStats: builder.query({
      query: (stationId: string) => `/show/live-stats/${stationId}`,
      providesTags: ["LiveStats"],
    }),
    getMyShows: builder.query({
      query: () => "/show/my-shows",
      providesTags: ["Show"],
    }),
    updateShow: builder.mutation({
      query: ({
        id,
        ...body
      }: {
        id: string;
        name?: string;
        description?: string;
        presenterId?: string | null;
        days?: string[];
        startTime?: string;
        endTime?: string;
        status?: "Active" | "Scheduled" | "Inactive";
      }) => ({
        url: `/show/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Show"],
    }),
  }),
});

export const {
  useGetShowsQuery,
  useGetEveryShowQuery,
  useGetShowsByStationQuery,
  useGetShowByIdQuery,
  useCreateShowMutation,
  useGetMyShowsQuery,
  useGetActiveShowQuery,
  useGetLiveStatsQuery,
  useUpdateShowMutation,
} = showApi;
