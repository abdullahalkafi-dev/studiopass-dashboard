import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQuery } from "@/features/api/baseApi";

export const statementApi = createApi({
  refetchOnReconnect: true,
  reducerPath: "statementApi",
  baseQuery,
  tagTypes: ["Statement"],
  endpoints: (builder) => ({
    getStatements: builder.query({
      query: ({ page = 1, limit = 20, station, show, country, type, search, startDate, endDate, userId }) => {
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("limit", String(limit));
        if (userId) params.set("userId", userId);
        if (station) params.set("station", station);
        if (show) params.set("show", show);
        if (country) params.set("country", country);
        if (type) params.set("type", type);
        if (search) params.set("search", search);
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);
        return `/listener-statement?${params.toString()}`;
      },
      providesTags: ["Statement"],
    }),

    getStatementById: builder.query({
      query: (id) => `/listener-statement/${id}`,
      providesTags: ["Statement"],
    }),

    getStatementKPIs: builder.query({
      query: ({ station, startDate, endDate }) => {
        const params = new URLSearchParams();
        if (station) params.set("station", station);
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);
        return `/listener-statement/kpis?${params.toString()}`;
      },
      providesTags: ["Statement"],
    }),

    exportStatements: builder.query({
      query: ({ station, show, country, type, search, startDate, endDate, format = "csv" }) => {
        const params = new URLSearchParams();
        if (station) params.set("station", station);
        if (show) params.set("show", show);
        if (country) params.set("country", country);
        if (type) params.set("type", type);
        if (search) params.set("search", search);
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);
        params.set("format", format);
        return {
          url: `/listener-statement/export?${params.toString()}`,
          responseHandler: (response) => response.text(),
        };
      },
    }),
  }),
});

export const {
  useGetStatementsQuery,
  useGetStatementByIdQuery,
  useGetStatementKPIsQuery,
  useLazyExportStatementsQuery,
} = statementApi;
