import { originalManifest } from './original.model.ts'
import { z } from 'zod'
import {
  brandFields,
  email,
  field,
  name,
  owner,
  passwordField,
  size,
  title,
  uuid,
} from './fields.schema.ts'
export const id = (value: unknown) => uuid.parse(value)
export const account = z.object({ email, password: passwordField(12) })
export const login = account.extend({ password: passwordField(1) })
export const upload = z.object({ id: uuid, owner, title, size, originalList: originalManifest })
export const editVideo = z.union([
  z.strictObject({ title }),
  z.strictObject({
    access: field(
      z.enum(['unlisted', 'private']),
      'Access',
      'Use a fresh link or restrict to the owner.',
      'private',
    ),
  }),
  z.strictObject({
    access: field(z.literal('password'), 'Access', 'Require a password.', 'password'),
    password: passwordField(8),
  }),
])
export const createKey = z.object({ owner, name })
export const branding = z.object(brandFields)
export const playback = z.object({
  session: field(
    uuid,
    'Session',
    'A fresh UUID for each play session.',
    '04b4d004-22b3-467d-8be3-f595fd96e458',
  ),
  seconds: field(
    z.number().int().nonnegative().max(86400),
    'Seconds',
    'Cumulative seconds played in this session.',
    10,
  ),
})
