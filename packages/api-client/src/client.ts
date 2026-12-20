import type { SourceKind } from '@asyncvideo/contracts/original.model'
import { desktop } from './desktop.ts'
import { videoSchema, type Video } from '@asyncvideo/contracts/video.model'
import { receivedSchema } from '@asyncvideo/contracts/response.schema'
import { validateBody } from '@asyncvideo/contracts/request.dto'
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export const api = async (path: string, method = 'GET', input?: unknown): Promise<unknown> => {
  const body = input ? validateBody(path, method, input) : undefined
  const isBinary = body instanceof Uint8Array
  const browserRequest = async () => {
    const response = await fetch('/api' + path, {
      method,
      signal: AbortSignal.timeout(90000),
      headers: body
        ? { 'Content-Type': isBinary ? 'application/octet-stream' : 'application/json' }
        : {},
      body: isBinary ? new Uint8Array(body) : JSON.stringify(body),
    })
    const content = await response.text()
    if (!response.ok && !response.headers.get('content-type')?.includes('json'))
      throw new ApiError(response.status, 'Server unavailable')
    const data: unknown = content ? JSON.parse(content) : null
    return { status: response.status, data }
  }
  const { status, data } = desktop ? await desktop.request(path, method, body) : await browserRequest()
  if (status >= 400)
    throw new ApiError(
      status,
      data && typeof data === 'object' && 'message' in data
        ? String(data.message)
        : 'Request failed (' + status + ')',
    )
  return data
}

export const watchPath = (video: Video) => '/watch/' + video.token
export const copy = (value: string) =>
  desktop ? desktop.copy(value) : navigator.clipboard.writeText(value)
export const message = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong'

export const beginUpload = async (
  request: import('@asyncvideo/contracts/upload-request.type').UploadRequest,
) => {
  return videoSchema.parse(await api('/videos', 'POST', request))
}
export const originalPath = (id: string, kind: SourceKind) => '/videos/' + id + '/originals/' + kind
export const sendPart = async (id: string, offset: number, data: Uint8Array, kind?: SourceKind) => {
  const path = kind ? originalPath(id, kind) : '/videos/' + id
  return receivedSchema.parse(await api(path + '/parts/' + offset, 'PUT', data))
}
export const editVideo = async (
  id: string,
  change: import('@asyncvideo/contracts/video-change.type').VideoChange,
) => {
  return videoSchema.parse(await api('/videos/' + id, 'PATCH', change))
}
