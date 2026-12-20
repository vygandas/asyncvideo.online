import { sourceKind } from '@asyncvideo/contracts/original.model'
import { CHUNK_SIZE } from '@asyncvideo/contracts/upload.constants'
import { uploadStatusSchema } from '@asyncvideo/contracts/upload-status.model'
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
import { origin } from './auth.service.ts'

import { brandSchema as brand } from '@asyncvideo/contracts/brand.model'
import { userSchema as user } from '@asyncvideo/contracts/user.model'
import { deviceSchema as device } from '@asyncvideo/contracts/device.model'
import { playbackSchema as playback } from '@asyncvideo/contracts/playback.model'
import { videoSchema as video } from '@asyncvideo/contracts/video.model'
import {
  emptySchema as empty,
  sessionSchema,
  receivedSchema,
  ticketSchema,
  errorSchema,
} from '@asyncvideo/contracts/response.schema'
const json = (schema: z.ZodType, summary?: string) => {
  const result = z.toJSONSchema(schema, { io: 'input' })
  return {
    'application/json': {
      schema: summary ? { title: summary, description: summary + ' response.', ...result } : result,
    },
  }
}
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
    [status]: { description: summary, content: json(result, summary) },
    default: { description: 'Request failed', content: json(errorSchema) },
  },
})
const post = (summary: string, result: z.ZodType, request?: z.ZodType) =>
  operation(summary, result, request, 201)

const parameter = (name: string) => ({
  name,
  in: 'path',
  required: true,
  schema: { type: 'string', format: 'uuid' },
})
const kind = { name: 'kind', in: 'path', required: true, schema: z.toJSONSchema(sourceKind) }
const offset = {
  name: 'offset',
  in: 'path',
  required: true,
  schema: { type: 'integer', minimum: 0, multipleOf: CHUNK_SIZE },
}
const append = {
  ...operation('Append exactly 4 MiB or all remaining bytes', receivedSchema),
  requestBody: { required: true, content: { 'application/octet-stream': binary } },
}
const begin = post('Start or resume an upload', UploadDto.result, UploadDto.schema)
const cancel = operation('Cancel an incomplete combined upload and release its reservation', empty)
const gone = {
  description: 'This recording was deleted. Stop retrying this ID.',
  content: json(errorSchema),
}
const token = parameter('token')
const recording = parameter('video')
const sessionAccessList = [session]
const publicAccessList = [{}, session, { PlaybackPass: [] }]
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
    '/api/login': { post: { ...post('Sign in', LoginDto.result, LoginDto.schema), security: [] } },
    '/api/logout': { post: { ...post('End session', empty), security: sessionAccessList } },
    '/api/session': {
      get: { ...operation('Current session', sessionSchema), security: [] },
    },
    '/api/me': { get: operation('Current user', user) },
    '/api/upload-status': {
      get: operation('Check my quota and worker availability', uploadStatusSchema),
    },
    '/api/events': {
      post: post('Issue a single-use ticket for /events', ticketSchema),
    },
    '/api/brand': {
      get: { ...operation('Read branding', brand), security: [] },
      put: {
        ...operation('Update branding as an administrator', BrandDto.result, BrandDto.schema),
        security: sessionAccessList,
      },
    },
    '/api/users': {
      get: { ...operation('List workspace members', z.array(user)), security: sessionAccessList },
      post: {
        ...post('Create a member', AccountDto.result, AccountDto.schema),
        security: sessionAccessList,
      },
    },
    '/api/users/{uid}': {
      parameters: [parameter('uid')],
      patch: {
        ...operation('Set account state', UserStateDto.result, UserStateDto.schema),
        security: sessionAccessList,
      },
    },
    '/api/keys': {
      get: { ...operation('List devices', z.array(device)), security: sessionAccessList },
      post: {
        ...post('Issue a device key', KeyDto.result, KeyDto.schema),
        security: sessionAccessList,
      },
    },
    '/api/keys/{key}': {
      parameters: [parameter('key')],
      delete: { ...operation('Revoke a device key', empty), security: sessionAccessList },
    },
    '/api/videos': {
      get: operation('List my videos', z.array(video)),
      post: { ...begin, responses: { ...begin.responses, 410: gone } },
    },
    [videoPath]: {
      parameters: [recording],
      get: operation('Get my video', video),
      patch: operation('Change title or access', EditDto.result, EditDto.schema),
      delete: operation('Delete my video', empty),
    },
    [videoPath + '/upload']: {
      parameters: [recording],
      delete: {
        ...cancel,
        responses: {
          ...cancel.responses,
          404: { description: 'Upload missing or owned by another account', content: json(errorSchema) },
          409: {
            description: 'Combined upload complete. Recording retained.',
            content: json(errorSchema),
          },
          410: gone,
        },
      },
    },
    [videoPath + '/retry']: { parameters: [recording], post: post('Retry processing', video) },
    [videoPath + '/parts/{offset}']: { parameters: [recording, offset], put: append },
    [videoPath + '/originals/{kind}/parts/{offset}']: {
      parameters: [recording, kind, offset],
      put: append,
    },
    [videoPath + '/originals/{kind}']: {
      parameters: [recording, kind],
      get: {
        summary: 'Download one completed source as the video owner',
        responses: {
          200: {
            description: 'Original recording bytes',
            content: { 'application/octet-stream': binary },
          },
          404: { description: 'Missing, incomplete or not owned by this account' },
        },
      },
    },
    [videoPath + '/captions']: {
      parameters: [recording],
      put: operation('Upload captions', CaptionsDto.result, CaptionsDto.schema),
    },
    [watch]: {
      parameters: [token],
      get: { ...operation('Get playback metadata', playback), security: publicAccessList },
    },
    [watch + '/unlock']: {
      parameters: [token],
      post: { ...post('Unlock playback', PasswordDto.result, PasswordDto.schema), security: [] },
    },
    [watch + '/play']: {
      parameters: [token],
      post: { ...post('Record watch time', PlayDto.result, PlayDto.schema), security: publicAccessList },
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
        security: publicAccessList,
        responses: { 200: { description: 'Media bytes', content: assetContent } },
      },
    },
  },
}
