import type { SourceKind } from '@asyncvideo/contracts/original.model'

export type DraftTrack = 'combined' | SourceKind

export interface Draft {
  id: string
  scope: string
  title: string
  trackList: DraftTrack[]
}
