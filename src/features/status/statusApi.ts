import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQuery } from "@/features/api/baseApi";

export type StatusReportReason = "spam" | "offensive" | "sexual_or_violent" | "misleading" | "other";

export interface StatusPost {
  _id: string;
  station?: { _id?: string; name?: string; stationCode?: string };
  type?: string;
  content?: string;
  media?: string;
  mediaType?: "image" | "video" | "sticker";
  thumbnail?: string;
  stickerUrl?: string;
  createdAt?: string;
  expiresAt?: string;
  viewCount?: number;
  likeCount?: number;
  /** Only sent to staff who may see this station's reports. Who reported is never included. */
  reportCount?: number;
  reportReasons?: { reason: StatusReportReason; count: number }[];
  /** Listeners' own words. Sent to the Super Admin only, on a single post. */
  reportNotes?: { reason: StatusReportReason; note: string; reportedAt: string }[];
}

export interface StatusMeta {
  total?: number;
  totalPage?: number;
  activeCount?: number;
  expiredCount?: number;
  totalViews?: number;
  totalLikes?: number;
}

interface StatusPage {
  data?: StatusPost[];
  meta?: StatusMeta;
}

const MAX_PAGES = 20;
// The shared 20 second limit is too short for media: a video is uploaded and then compressed on the server
const IMAGE_TIMEOUT_MS = 2 * 60_000;
const VIDEO_TIMEOUT_MS = 10 * 60_000;

export const statusApi = createApi({
  refetchOnReconnect: true,
  reducerPath: "statusApi",
  baseQuery,
  tagTypes: ["Status"],
  endpoints: (builder) => ({
    getStationStatuses: builder.query({
      query: ({ stationId, page = 1, limit = 20 }) => {
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("limit", String(limit));
        return `/status/station/${stationId}?${params.toString()}`;
      },
      providesTags: ["Status"],
    }),

    getAllStationStatuses: builder.query({
      query: ({ stationId, page = 1, limit = 20 }) => {
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("limit", String(limit));
        return `/status/station/${stationId}/all?${params.toString()}`;
      },
      providesTags: ["Status"],
    }),

    /** Every post of a station. Search, filters and ranking need the whole list because the server only pages it. */
    getEveryStationStatus: builder.query<StatusPage, { stationId: string }>({
      async queryFn({ stationId }, _api, _extra, fetchPage) {
        const get = (page: number) => fetchPage(`/status/station/${stationId}/all?page=${page}&limit=100`);
        const first = await get(1);
        if (first.error) return { error: first.error };
        const { data = [], meta } = first.data as StatusPage;
        const pages = Math.min(meta?.totalPage ?? 1, MAX_PAGES);
        const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => get(i + 2)));
        const failed = rest.find((r) => r.error);
        if (failed?.error) return { error: failed.error };
        return { data: { data: [...data, ...rest.flatMap((r) => (r.data as StatusPage).data ?? [])], meta } };
      },
      providesTags: ["Status"],
    }),

    getStatusById: builder.query({
      query: (id) => `/status/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Status", id }],
    }),

    createStatus: builder.mutation({
      query: ({ content, media, mediaType, thumbnail, stickerUrl, expiresAt, stationId }) => ({
        url: "/status",
        method: "POST",
        body: { content, media, mediaType, thumbnail, stickerUrl, expiresAt, stationId },
      }),
      invalidatesTags: ["Status"],
    }),

    deleteStatus: builder.mutation({
      query: (id) => ({
        url: `/status/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Status"],
    }),

    uploadStatusMedia: builder.mutation({
      query: (file: File) => {
        const formData = new FormData();
        formData.append("image", file);
        return {
          url: "/status/upload-media",
          method: "POST",
          body: formData,
          timeout: IMAGE_TIMEOUT_MS,
        };
      },
    }),

    /** Picture for one answer of a station poll */
    uploadOptionImage: builder.mutation<{ data?: { optionImage?: string; media?: string } }, File>({
      query: (file) => {
        const formData = new FormData();
        formData.append("optionImage", file);
        formData.append("isOptionImage", "true");
        return { url: "/status/upload", method: "POST", body: formData, timeout: IMAGE_TIMEOUT_MS };
      },
    }),

    uploadStatusVideo: builder.mutation({
      query: (input: File | { file: File; trimStartSec?: number }) => {
        const file = input instanceof File ? input : input.file;
        const trimStartSec =
          input instanceof File ? 0 : Number(input.trimStartSec || 0);
        const formData = new FormData();
        // trimStartSec must be present before the file field for multer body parse
        if (trimStartSec > 0) {
          formData.append("trimStartSec", String(trimStartSec));
        }
        formData.append("video", file);
        return {
          url: "/status/upload-video",
          method: "POST",
          body: formData,
          timeout: VIDEO_TIMEOUT_MS,
        };
      },
    }),
  }),
});

export const {
  useGetStationStatusesQuery,
  useGetAllStationStatusesQuery,
  useGetEveryStationStatusQuery,
  useGetStatusByIdQuery,
  useCreateStatusMutation,
  useDeleteStatusMutation,
  useUploadStatusMediaMutation,
  useUploadOptionImageMutation,
  useUploadStatusVideoMutation,
} = statusApi;
