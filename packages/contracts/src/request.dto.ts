import { dto } from './dto.factory.ts'
import { z } from 'zod'
import { disabled, field, passwordField } from './fields.schema.ts'
import { brandSchema } from './brand.model.ts'
import { userSchema } from './user.model.ts'
import { videoSchema } from './video.model.ts'
import { emptySchema, issuedKeySchema } from './response.schema.ts'
import { account, branding, createKey, editVideo, login, playback, upload } from './schemas.ts'

const credentials = { email: 'member@example.org', password: 'example-only-passphrase' }
export const LoginDto = dto(
  'Sign in',
  'Start a seven-day browser session.',
  login,
  credentials,
  userSchema,
)
export const AccountDto = dto(
  'New user',
  'Create a member account with a password of at least 12 characters.',
  account,
  credentials,
  userSchema,
)
export const UserStateDto = dto(
  'Membership',
  'Disabling an account revokes its keys and sessions.',
  z.object({ disabled }),
  { disabled: true },
  emptySchema,
)
export const KeyDto = dto(
  'Device key',
  'Use a distinct key for each recorder. Only admins may choose another owner.',
  createKey,
  { name: 'Office laptop' },
  issuedKeySchema,
)
export const BrandDto = dto(
  'Workspace branding',
  'Use a PNG, JPEG or WebP data URL, or clear the logo with an empty string.',
  branding,
  { name: 'Northwind', logo: '' },
  brandSchema,
)
export const UploadDto = dto(
  'Upload',
  'Start or resume using the original UUID, byte size and optional private source manifest.',
  upload,
  { id: 'bf14c2cf-18a3-4f4e-8ec2-4c95460228e9', title: 'Product walkthrough', size: 3024000 },
  videoSchema,
)
export const EditDto = dto(
  'Video change',
  'Rename a video or rotate the share token by setting its access.',
  editVideo,
  { access: 'private' },
  videoSchema,
)
export const CaptionsDto = dto(
  'Captions',
  'Attach WebVTT subtitles to a video.',
  z.object({
    text: field(
      z
        .string()
        .max(350000)
        .regex(/^WEBVTT[ \t]*\r?\n/),
      'Captions',
      'WebVTT text.',
      'WEBVTT\n',
    ),
  }),
  { text: 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nWelcome' },
  videoSchema,
)
export const PasswordDto = dto(
  'Play protected video',
  'Set a scoped eight-hour playback cookie.',
  z.object({ password: passwordField(1) }),
  { password: 'example-only' },
  emptySchema,
)
export const PlayDto = dto(
  'Watch time',
  'Record cumulative seconds played for one viewing session.',
  playback,
  { session: '04b4d004-22b3-467d-8be3-f595fd96e458', seconds: 10 },
  emptySchema,
)

interface BodyParser {
  parse(data: unknown): unknown
}
export const validateBody = (path: string, method: string, body: unknown) => {
  const fixed: Record<string, BodyParser> = {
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
  if (path.endsWith('/play')) return PlayDto.parse(body)
  return body
}
