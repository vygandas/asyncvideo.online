import { z } from 'zod'
import { field, created, title } from './fields.schema.ts'
export const playbackSchema = z
  .object({
    title,
    created,
    duration: field(z.number().nonnegative(), 'Duration', 'Length of the video in seconds.', 18.5),
    captions: field(z.boolean(), 'Captions', 'Whether a WebVTT track is available.', true),
  })
  .meta({ title: 'Playback', description: 'Public playback metadata.' })
export type Playback = z.infer<typeof playbackSchema>
