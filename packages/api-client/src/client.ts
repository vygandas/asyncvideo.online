import type { Video } from '@asyncvideo/contracts'
import { validateBody } from '@asyncvideo/contracts/request.dto'
export type Connection = { server: string; persistent: boolean; whisper: boolean }
export type Source = { id: string; name: string; preview: string }
interface Recorder {
  state(): Promise<Connection>
  connect(server: string, key: string): Promise<Connection>
  disconnect(): Promise<void>
  request(path: string, method: string, body: unknown): Promise<{ status: number; data: unknown }>
  copy(value: string): Promise<void>
  open(path: string): Promise<void>
  sources(): Promise<Source[]>
  choose(id: string): void
  recording(active: boolean): Promise<void>
  transcribe(bytes?: Uint8Array): Promise<string>
  onShortcut(fn: (command: string) => void): () => void
}
declare global {
  interface Window {
    recorder?: Recorder
  }
}
export const desktop = window.recorder
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export const api = async <T = void>(path: string, method = 'GET', input?: unknown): Promise<T> => {
  const body = input ? validateBody(path, method, input) : undefined
  const binary = body instanceof Uint8Array
  const browserRequest = async () => {
    const response = await fetch('/api' + path, {
      method,
      signal: AbortSignal.timeout(90000),
      headers: body ? { 'Content-Type': binary ? 'application/octet-stream' : 'application/json' } : {},
      body: binary ? new Uint8Array(body) : JSON.stringify(body),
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
  return data as T
}

export const watchPath = (video: Video) => '/watch/' + video.token
export const copy = (value: string) =>
  desktop ? desktop.copy(value) : navigator.clipboard.writeText(value)
export const message = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong'

export const beginUpload = async (request: import('@asyncvideo/contracts/schemas').UploadRequest) => {
  return api<Video>('/videos', 'POST', request)
}
export const sendPart = async (id: string, offset: number, data: Uint8Array) => {
  return api<{ received: number }>('/videos/' + id + '/parts/' + offset, 'PUT', data)
}
export const editVideo = async (
  id: string,
  change: import('@asyncvideo/contracts/schemas').VideoChange,
) => {
  return api<Video>('/videos/' + id, 'PATCH', change)
}
