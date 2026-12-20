import type { Connection } from './connection.interface.ts'
import type { Source } from './source.interface.ts'
import type { Preferences } from './preferences.interface.ts'
interface Reply {
  status: number
  data: unknown
}
interface Recorder {
  state(): Promise<Connection>
  connect(server: string, key: string): Promise<Connection>
  disconnect(): Promise<void>
  request(path: string, method: string, body: unknown): Promise<Reply>
  readAsset(token: string, asset: string, isPublic: boolean): Promise<Uint8Array>
  downloadSource(id: string, kind: string, format: string): Promise<void>
  copy(value: string): Promise<void>
  open(path: string): Promise<void>
  sources(): Promise<Source[]>
  choose(id: string): void
  recording(state: 'idle' | 'recording' | 'paused'): Promise<string[]>
  preferences(): Promise<Preferences>
  configure(shortcut: string, isTrayEnabled: boolean): Promise<Preferences>
  transcribe(bytes?: Uint8Array): Promise<string>
  onShortcut(fn: (command: string) => void): () => void
}
declare global {
  interface Window {
    recorder?: Recorder
  }
}
export const desktop = window.recorder
