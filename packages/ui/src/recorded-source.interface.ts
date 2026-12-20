import type { SourceKind } from '@asyncvideo/contracts/original.model'

export interface RecordedSource {
  kind: SourceKind
  blob: Blob
}
