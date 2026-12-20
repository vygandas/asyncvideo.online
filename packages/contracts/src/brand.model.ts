import { z } from 'zod'
import { field, brandFields } from './fields.schema.ts'
export const brandSchema = z
  .object({
    ...brandFields,
    source: field(
      z.union([z.httpUrl(), z.literal('')]),
      'Source',
      'Source for this deployment.',
      'https://github.com/vygandas/asyncvideo.online',
    ),
  })
  .meta({ title: 'Brand', description: 'Workspace identity.' })
export type Brand = z.infer<typeof brandSchema>
