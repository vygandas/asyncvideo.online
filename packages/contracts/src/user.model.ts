import { z } from 'zod'
import { field, uuid, email, disabled } from './fields.schema.ts'
export const userSchema = z
  .object({
    id: uuid,
    email,
    admin: field(z.boolean(), 'Administrator', 'Can manage the workspace.', false),
    disabled,
  })
  .meta({ title: 'User', description: 'Member account.' })
export type User = z.infer<typeof userSchema>
