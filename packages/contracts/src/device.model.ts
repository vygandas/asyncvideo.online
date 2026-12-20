import { z } from 'zod'
import { uuid, email, created, name } from './fields.schema.ts'
export const deviceSchema = z
  .object({ id: uuid, email, created, name })
  .meta({ title: 'Device', description: 'Device key metadata without the secret.' })
export type Device = z.infer<typeof deviceSchema>
