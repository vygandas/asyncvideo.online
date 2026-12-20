import { ValidateBy, validateSync } from 'class-validator'
import { z } from 'zod'
import { account, branding, createKey, editVideo, login, playback, upload } from './schemas.ts'

const dto = <T extends z.ZodType>(
  title: string,
  description: string,
  schema: T,
  example: z.input<T>,
) => {
  class RequestDto {
    static schema = schema.meta({ title, description, examples: [example] })
    constructor(readonly data: unknown) {}
    static parse(input: unknown): z.output<T> {
      const [issue] = validateSync(new RequestDto(input))
      if (issue)
        throw new z.ZodError([
          { code: 'custom', path: [], message: issue.constraints?.contract || 'Invalid input' },
        ])
      return schema.parse(input)
    }
  }
  ValidateBy({
    name: 'contract',
    validator: {
      validate: (value) => schema.safeParse(value).success,
      defaultMessage: (args) => {
        const result = schema.safeParse(args?.value)
        const issue = result.error?.issues[0]
        return issue ? [...issue.path, issue.message].join(' ') : 'Invalid input'
      },
    },
  })(RequestDto.prototype, 'data')
  return RequestDto
}
const credentials = { email: 'member@example.org', password: 'example-only-passphrase' }
export const LoginDto = dto('Sign in', 'Start a seven-day browser session.', login, credentials)
export const AccountDto = dto(
  'New user',
  'Create a member account with a password of at least 12 characters.',
  account,
  credentials,
)
export const UserStateDto = dto(
  'Membership',
  'Disabling an account revokes its keys and sessions.',
  z.object({ disabled: z.boolean() }),
  { disabled: true },
)
export const KeyDto = dto(
  'Device key',
  'Use a distinct key for each recorder. Only admins may choose another owner.',
  createKey,
  { name: 'Office laptop' },
)
export const BrandDto = dto(
  'Workspace branding',
  'Use a PNG, JPEG or WebP data URL, or clear the logo with an empty string.',
  branding,
  { name: 'Northwind', logo: '' },
)
export const UploadDto = dto(
  'Upload',
  'Start or resume an upload using the original UUID and size in bytes.',
  upload,
  { id: 'bf14c2cf-18a3-4f4e-8ec2-4c95460228e9', title: 'Product walkthrough', size: 3024000 },
)
export const EditDto = dto(
  'Video change',
  'Rename a video or rotate the share token by setting its access.',
  editVideo,
  { access: 'private' },
)
export const CaptionsDto = dto(
  'Captions',
  'Attach WebVTT subtitles to a video.',
  z.object({
    text: z
      .string()
      .max(350000)
      .regex(/^WEBVTT[ \t]*\r?\n/),
  }),
  { text: 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nWelcome' },
)
export const PasswordDto = dto(
  'Play protected video',
  'Set a scoped eight-hour playback cookie.',
  z.object({ password: z.string().min(1).max(256) }),
  { password: 'example-only' },
)
export const PlayDto = dto(
  'Watch time',
  'Record cumulative seconds played for one viewing session.',
  playback,
  { session: '04b4d004-22b3-467d-8be3-f595fd96e458', seconds: 10 },
)

export const validateBody = (path: string, method: string, body: unknown) => {
  const fixed: Record<string, { parse: (data: unknown) => unknown }> = {
    'POST /login': LoginDto,
    'POST /users': AccountDto,
    'POST /keys': KeyDto,
    'PUT /brand': BrandDto,
    'POST /videos': UploadDto,
  }
  const contract = fixed[method + ' ' + path]
  if (contract) return contract.parse(body)
  if (method === 'PATCH' && path.startsWith('/users/')) return UserStateDto.parse(body)
  if (method === 'PATCH' && path.startsWith('/videos/')) return EditDto.parse(body)
  if (path.endsWith('/captions')) return CaptionsDto.parse(body)
  if (path.endsWith('/unlock')) return PasswordDto.parse(body)
  return body
}
