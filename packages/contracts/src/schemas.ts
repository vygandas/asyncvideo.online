import { z } from 'zod'
export const id = (value: unknown) => z.uuid().parse(value)
export const label = z.string().trim().min(1).max(150)
export const account = z.object({
  email: z.email().max(254).toLowerCase(),
  password: z.string().min(12).max(256),
})
export const login = account.extend({ password: z.string().max(256) })
export const upload = z.object({
  id: z.uuid(),
  owner: z.uuid().optional(),
  title: label,
  size: z.number().int().positive(),
})
export const editVideo = z.union([
  z.object({ title: label }).strict(),
  z.object({ access: z.enum(['unlisted', 'private']) }).strict(),
  z.object({ access: z.literal('password'), password: z.string().min(8).max(256) }).strict(),
])
export const createKey = z.object({ owner: z.uuid().optional(), name: label })
export const branding = z.object({
  name: label.max(48),
  logo: z
    .string()
    .max(350000)
    .regex(/^(data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*)?$/),
})
export const playback = z.object({
  session: z.uuid(),
  seconds: z.number().int().nonnegative().max(86400),
})
export type UploadRequest = z.infer<typeof upload>
export type VideoChange = z.infer<typeof editVideo>
export type LoginRequest = z.infer<typeof login>
export type KeyRequest = z.infer<typeof createKey>
