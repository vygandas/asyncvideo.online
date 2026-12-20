import { api, ApiError, message } from '@asyncvideo/api-client'
import { brandSchema, type Brand } from '@asyncvideo/contracts/brand.model'
import { deviceSchema, type Device } from '@asyncvideo/contracts/device.model'
import { uploadStatusSchema, type UploadStatus } from '@asyncvideo/contracts/upload-status.model'
import { userSchema, type User } from '@asyncvideo/contracts/user.model'
import { videoSchema, type Video } from '@asyncvideo/contracts/video.model'
import { createApi } from '@reduxjs/toolkit/query/react'

export const tagList = ['Videos', 'Keys', 'Users', 'Brand'] as const
export const dashboardApi = createApi({
  reducerPath: 'dashboard',
  baseQuery: async (path: string) => {
    try {
      return { data: await api(path) }
    } catch (error) {
      return { error: { status: error instanceof ApiError ? error.status : 0, message: message(error) } }
    }
  },
  tagTypes: tagList,
  endpoints: (builder) => ({
    uploadStatus: builder.query<UploadStatus, void>({
      query: () => '/upload-status',
      transformResponse: (data: unknown) => uploadStatusSchema.parse(data),
      providesTags: ['Videos'],
    }),
    videos: builder.query<Video[], void>({
      query: () => '/videos',
      transformResponse: (data: unknown) => videoSchema.array().parse(data),
      providesTags: ['Videos'],
    }),
    users: builder.query<User[], void>({
      query: () => '/users',
      transformResponse: (data: unknown) => userSchema.array().parse(data),
      providesTags: ['Users'],
    }),
    devices: builder.query<Device[], void>({
      query: () => '/keys',
      transformResponse: (data: unknown) => deviceSchema.array().parse(data),
      providesTags: ['Keys'],
    }),
    brand: builder.query<Brand, void>({
      query: () => '/brand',
      transformResponse: (data: unknown) => brandSchema.parse(data),
      providesTags: ['Brand'],
    }),
  }),
})
