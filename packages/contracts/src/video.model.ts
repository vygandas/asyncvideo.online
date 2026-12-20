import { originals } from './original.model.ts'
import { z } from 'zod'
import { field, uuid, size } from './fields.schema.ts'
import { playbackSchema } from './playback.model.ts'
export const receivedBytes = field(
  z.number().int().nonnegative(),
  'Received',
  'Bytes stored by the server.',
  3024000,
)
export const videoSchema = z
  .object({
    ...playbackSchema.shape,
    id: uuid,
    token: field(uuid, 'Share token', 'Current share token.', 'daac14b6-9ef6-48ea-9f4b-5edabd09decb'),
    access: field(z.enum(['unlisted', 'private', 'password']), 'Access', 'Playback policy.', 'unlisted'),
    status: field(
      z.enum(['uploading', 'queued', 'processing', 'ready', 'failed']),
      'Status',
      'Processing stage.',
      'ready',
    ),
    size,
    received: receivedBytes,
    originalList: originals.optional(),
    views: field(z.number().int().nonnegative(), 'Views', 'Number of playback sessions.', 4),
    seconds: field(z.number().nonnegative(), 'Watch time', 'Total seconds played.', 42),
  })
  .meta({ title: 'Video', description: 'Recording details and playback statistics.' })
export type Video = z.infer<typeof videoSchema>
