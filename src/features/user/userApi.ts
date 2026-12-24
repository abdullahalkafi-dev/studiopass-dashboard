import { baseApi } from "@/features/api/baseApi";

export type StaffRole = "partner_admin" | "station_admin" | "media_station" | "presenter" | "customer_care";

export interface StaffMember {
  id: string;
  fullName?: string;
  username?: string | null;
  avatar?: string | null;
  role: StaffRole;
  email?: string | null;
  phone?: string | null;
  station: {
    id: string;
    name: string;
    stationCode: string;
    category: string;
    logo?: string | null;
    coverImage?: string | null;
    description?: string | null;
    website?: string | null;
  } | null;
  /** Contact details come with partner admins only */
  partner: { id: string; name: string; contactEmail?: string | null; contactPhone?: string | null } | null;
  country: { id: string; name: string } | null;
  scopeType?: "global" | "country" | null;
  isActive: boolean;
  createdAt: string;
}

export interface StaffParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
  station?: string;
  country?: string;
  partner?: string;
  isActive?: string;
}

interface StaffPage {
  data: StaffMember[];
  meta: { page: number; limit: number; total: number; totalPage: number; activeTotal: number; inactiveTotal: number };
}

export const userApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getStaff: builder.query<StaffPage, StaffParams>({
      query: (params) => {
        const searchParams = new URLSearchParams();
        for (const [key, value] of Object.entries(params)) if (value) searchParams.set(key, String(value));
        return `/user/staff?${searchParams.toString()}`;
      },
      // Every create, edit and disable of staff, partners or stations can change this list
      providesTags: ["User", "Presenter", "MediaStation", "Partner", "Station"],
    }),
    getStationAdmins: builder.query({
      query: (params?: { page?: number; limit?: number; search?: string; station?: string; isActive?: string }) => {
        const searchParams = new URLSearchParams();
        if (params?.page) searchParams.set("page", String(params.page));
        if (params?.limit) searchParams.set("limit", String(params.limit));
        if (params?.search) searchParams.set("search", params.search);
        if (params?.station) searchParams.set("station", params.station);
        if (params?.isActive) searchParams.set("isActive", params.isActive);
        return `/user/station-admins?${searchParams.toString()}`;
      },
      providesTags: ["User"],
    }),
    getCustomerCareUsers: builder.query({
      query: (params?: { page?: number; limit?: number; search?: string; country?: string; isActive?: string }) => {
        const searchParams = new URLSearchParams();
        if (params?.page) searchParams.set("page", String(params.page));
        if (params?.limit) searchParams.set("limit", String(params.limit));
        if (params?.search) searchParams.set("search", params.search);
        if (params?.country) searchParams.set("country", params.country);
        if (params?.isActive) searchParams.set("isActive", params.isActive);
        return `/user/customer-care?${searchParams.toString()}`;
      },
      providesTags: ["User"],
    }),
    getTopFans: builder.query({
      query: () => "/user/top-fans",
      providesTags: ["User"],
    }),
    getTopFanById: builder.query({
      query: (id: string) => `/user/top-fans/${id}`,
      providesTags: (_result, _error, id) => [{ type: "User" as const, id }],
    }),
    getUserById: builder.query({
      query: (id: string) => `/user/${id}`,
      providesTags: (_result, _error, id) => [{ type: "User", id }],
    }),
    deactivateUser: builder.mutation({
      query: (id: string) => ({
        url: `/user/${id}/deactivate`,
        method: "PATCH",
      }),
      invalidatesTags: ["User"],
    }),
    reactivateUser: builder.mutation({
      query: (id: string) => ({
        url: `/user/${id}/reactivate`,
        method: "PATCH",
      }),
      invalidatesTags: ["User"],
    }),
    updateUser: builder.mutation({
      query: ({
        id,
        ...body
      }: {
        id: string;
        fullName?: string;
        email?: string;
        phone?: string;
        stationId?: string;
        password?: string;
      }) => ({
        url: `/user/${id}`,
        method: "PATCH",
        body,
      }),
      // Station lists show the station admin's contact details
      invalidatesTags: ["User", "Station"],
    }),
    updateMyProfile: builder.mutation({
      query: (body: FormData | { fullName?: string; email?: string; phone?: string; avatar?: string }) => ({
        url: "/user/profile",
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["User"],
    }),
    getMyProfile: builder.query<any, void>({
      query: () => "/user/profile",
      providesTags: ["User"],
    }),
    createCustomerCareAgent: builder.mutation({
      query: (body: { fullName: string; username: string; email?: string; phone?: string; password: string; scopeType?: "global" | "country"; countryId?: string }) => ({
        url: "/user/create-customer-care",
        method: "POST",
        body,
      }),
      invalidatesTags: ["User"],
    }),
  }),
});

export const {
  useGetStaffQuery,
  useLazyGetStaffQuery,
  useGetStationAdminsQuery,
  useGetCustomerCareUsersQuery,
  useGetTopFansQuery,
  useGetTopFanByIdQuery,
  useGetUserByIdQuery,
  useDeactivateUserMutation,
  useReactivateUserMutation,
  useUpdateUserMutation,
  useUpdateMyProfileMutation,
  useGetMyProfileQuery,
  useCreateCustomerCareAgentMutation,
} = userApi;
