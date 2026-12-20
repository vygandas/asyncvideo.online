export const CHUNK_SIZE = 4 * 1024 * 1024
export type User = { id: string; email: string; admin: boolean; disabled: boolean }
export type Device = { id: string; name: string; email: string; created: string }
export type Brand = { name: string; logo: string; source: string }
export type Access = 'unlisted' | 'private' | 'password'
export type Video = {
  id: string
  title: string
  token: string
  access: Access
  created: string
  status: 'uploading' | 'queued' | 'processing' | 'ready' | 'failed'
  size: number
  received: number
  duration: number
  views: number
  seconds: number
  captions: boolean
}
export type Playback = Pick<Video, 'title' | 'duration' | 'captions' | 'created'>
