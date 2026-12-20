import { CHUNK_SIZE } from '@asyncvideo/contracts'
import {
  AccountDto,
  BrandDto,
  CaptionsDto,
  EditDto,
  KeyDto,
  LoginDto,
  PasswordDto,
  PlayDto,
  UploadDto,
  UserStateDto,
} from '@asyncvideo/contracts/request.dto'
import { z } from 'zod'
import { origin } from './auth.ts'

const email = z.email()
const id = z.uuid()
const created = z.iso.datetime()
const user = z.object({ id, email, admin: z.boolean(), disabled: z.boolean() })
const brand = BrandDto.schema.extend({ source: z.string() })
const device = z.object({ id, email, created, name: z.string() })
const playback = z.object({ title: z.string(), created, duration: z.number(), captions: z.boolean() })
const video = playback.extend({
  id,
  token: z.uuid(),
  access: z.enum(['unlisted', 'private', 'password']),
  status: z.enum(['uploading', 'queued', 'processing', 'ready', 'failed']),
  size: z.number(),
  received: z.number(),
  views: z.number(),
  seconds: z.number(),
})
const json = (schema: z.ZodType) => ({
  'application/json': { schema: z.toJSONSchema(schema, { io: 'input' }) },
})
const session = { Session: [] }
const deviceKey = { DeviceKey: [] }
const binary = { schema: { type: 'string', format: 'binary' } }
const assetContent = Object.fromEntries(
  ['application/vnd.apple.mpegurl', 'video/mp2t', 'text/vtt', 'image/jpeg'].map((type) => [
    type,
    binary,
  ]),
)
const operation = (summary: string, result: z.ZodType, body?: z.ZodType, status = 200) => ({
  summary,
  ...(body ? { requestBody: { required: true, content: json(body) } } : {}),
  responses: {
    [status]: { description: summary, content: json(result) },
    default: { description: 'Request failed', content: json(z.object({ message: z.string() })) },
  },
})
const post = (summary: string, result: z.ZodType, request?: z.ZodType) =>
  operation(summary, result, request, 201)
const empty = z.object({})
const parameter = (name: string) => ({
  name,
  in: 'path',
  required: true,
  schema: { type: 'string', format: 'uuid' },
})
const token = parameter('token')
const recording = parameter('video')
const signedIn = [session]
const publicAccess = [{}, session, { PlaybackPass: [] }]
const videoPath = '/api/videos/{video}'
const watch = '/api/watch/{token}'
export const openapi = {
  openapi: '3.1.0',
  info: {
    title: 'Asyncvideo',
    description: 'Recordings, accounts, playback and device uploads.',
    version: '0.1.0',
    license: { name: 'AGPL-3.0-only' },
  },
  servers: [{ url: origin }],
  components: {
    securitySchemes: {
      Session: { type: 'apiKey', in: 'cookie', name: 'session' },
      DeviceKey: { type: 'http', scheme: 'bearer', description: 'A device key beginning with av_' },
      PlaybackPass: {
        type: 'apiKey',
        in: 'cookie',
        name: 'watch_{token}',
        description: 'Returned by the unlock endpoint for a specific share token',
      },
    },
  },
  security: [session, deviceKey],
  paths: {
    '/api/login': { post: { ...post('Sign in', user, LoginDto.schema), security: [] } },
    '/api/logout': { post: { ...post('End session', empty), security: signedIn } },
    '/api/session': {
      get: { ...operation('Current session', z.object({ user: user.nullable() })), security: [] },
    },
    '/api/me': { get: operation('Current user', user) },
    '/api/events': {
      post: post('Issue a single-use ticket for /events', z.object({ ticket: z.string() })),
    },
    '/api/brand': {
      get: { ...operation('Read branding', brand), security: [] },
      put: {
        ...operation('Update branding as an administrator', brand, BrandDto.schema),
        security: signedIn,
      },
    },
    '/api/users': {
      get: { ...operation('List workspace members', z.array(user)), security: signedIn },
      post: { ...post('Create a member', user, AccountDto.schema), security: signedIn },
    },
    '/api/users/{uid}': {
      parameters: [parameter('uid')],
      patch: { ...operation('Set account state', empty, UserStateDto.schema), security: signedIn },
    },
    '/api/keys': {
      get: { ...operation('List devices', z.array(device)), security: signedIn },
      post: {
        ...post('Issue a device key', z.object({ id, key: z.string() }), KeyDto.schema),
        security: signedIn,
      },
    },
    '/api/keys/{key}': {
      parameters: [parameter('key')],
      delete: { ...operation('Revoke a device key', empty), security: signedIn },
    },
    '/api/videos': {
      get: operation('List my videos', z.array(video)),
      post: post('Start or resume an upload', video, UploadDto.schema),
    },
    [videoPath]: {
      parameters: [recording],
      get: operation('Get my video', video),
      patch: operation('Change title or access', video, EditDto.schema),
      delete: operation('Delete my video', empty),
    },
    [videoPath + '/retry']: { parameters: [recording], post: post('Retry processing', video) },
    [videoPath + '/parts/{offset}']: {
      parameters: [
        recording,
        {
          name: 'offset',
          in: 'path',
          required: true,
          schema: { type: 'integer', minimum: 0, multipleOf: CHUNK_SIZE },
        },
      ],
      put: {
        ...operation('Append exactly 4 MiB or all remaining bytes', z.object({ received: z.number() })),
        requestBody: { required: true, content: { 'application/octet-stream': binary } },
      },
    },
    [videoPath + '/captions']: {
      parameters: [recording],
      put: operation('Upload captions', video, CaptionsDto.schema),
    },
    [watch]: {
      parameters: [token],
      get: { ...operation('Get playback metadata', playback), security: publicAccess },
    },
    [watch + '/unlock']: {
      parameters: [token],
      post: { ...post('Unlock playback', empty, PasswordDto.schema), security: [] },
    },
    [watch + '/play']: {
      parameters: [token],
      post: { ...post('Record watch time', empty, PlayDto.schema), security: publicAccess },
    },
    [watch + '/{asset}']: {
      parameters: [
        token,
        {
          name: 'asset',
          in: 'path',
          required: true,
          schema: {
            type: 'string',
            examples: ['index.m3u8', 'part00000.ts', 'poster.jpg', 'captions.vtt'],
          },
        },
      ],
      get: {
        summary: 'Stream protected media',
        security: publicAccess,
        responses: { 200: { description: 'Media bytes', content: assetContent } },
      },
    },
  },
}
