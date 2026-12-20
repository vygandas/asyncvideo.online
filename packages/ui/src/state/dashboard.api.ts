import { api, ApiError, message } from '@asyncvideo/api-client'
import type { Brand, Device, User, Video } from '@asyncvideo/contracts'
import { createApi } from '@reduxjs/toolkit/query/react'

export const tagList = ['Videos', 'Keys', 'Users', 'Brand'] as const
export const dashboardApi = createApi({
  reducerPath: 'dashboard',
  baseQuery: async (path: string) => {
    try {
      return { data: await api<unknown>(path) }
    } catch (error) {
      return { error: { status: error instanceof ApiError ? error.status : 0, message: message(error) } }
    }
  },
  tagTypes: tagList,
  endpoints: (builder) => ({
    videos: builder.query<Video[], void>({ query: () => '/videos', providesTags: ['Videos'] }),
    users: builder.query<User[], void>({ query: () => '/users', providesTags: ['Users'] }),
    devices: builder.query<Device[], void>({ query: () => '/keys', providesTags: ['Keys'] }),
    brand: builder.query<Brand, void>({ query: () => '/brand', providesTags: ['Brand'] }),
  }),
})
