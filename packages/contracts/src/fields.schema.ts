import { z } from 'zod'
export const field = <T extends z.ZodType>(
  schema: T,
  title: string,
  description: string,
  example: z.input<T>,
) => schema.meta({ title, description, examples: [example] })
export const uuid = field(
  z.uuid(),
  'Identifier',
  'Stable UUID for this resource.',
  'bf14c2cf-18a3-4f4e-8ec2-4c95460228e9',
)
export const created = field(
  z.iso.datetime(),
  'Created',
  'UTC creation time.',
  '2026-03-04T10:00:00.000Z',
)
export const email = field(
  z.email().max(254).toLowerCase(),
  'Email',
  'Account email address.',
  'member@example.org',
)
export const name = field(z.string().trim().min(1).max(150), 'Name', 'Display name.', 'Office laptop')
export const title = field(name, 'Title', 'Recording title.', 'Product walkthrough')
export const disabled = field(z.boolean(), 'Disabled', 'Whether the account is suspended.', false)
export const owner = field(
  uuid.optional(),
  'Owner',
  'Recording owner. Defaults to the current account.',
  'bf14c2cf-18a3-4f4e-8ec2-4c95460228e9',
)
export const size = field(
  z.number().int().positive(),
  'Size',
  'Original recording size in bytes.',
  3024000,
)
export const passwordField = (min: number) =>
  field(
    z.string().min(min).max(256),
    'Password',
    'Secret provided over HTTPS.',
    'example-only-passphrase',
  )
export const brandFields = {
  name: field(name.max(48), 'Organization', 'Public organization name.', 'Northwind'),
  logo: field(
    z
      .string()
      .max(350000)
      .regex(/^(data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*)?$/),
    'Logo',
    'Image data URL or empty string to remove it.',
    '',
  ),
}
