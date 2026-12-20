import { message } from '@asyncvideo/api-client'
import { useEffect, useState } from 'react'
import type { Draft, DraftTrack } from './draft.interface'
import { interruptedDrafts, readTrack } from './draft.util'
import { LocalRecording } from './local-recording.molecule'
import { download } from './outbox.hook'
import { clearDraft } from './recording-store.util'

interface RecoveryProps {
  scope: string
  isOffline?: boolean
}

export const Recovery = ({ scope, isOffline }: RecoveryProps) => {
  const [draftList, setDraftList] = useState<Draft[]>([])
  const [error, setError] = useState('')
  const report = (reason: unknown) => setError(message(reason))
  useEffect(() => {
    void interruptedDrafts(scope).then(setDraftList, report)
  }, [scope])
  const save = async (draft: Draft, kind: DraftTrack) => {
    setError('')
    const blob = await readTrack(draft, kind)
    download({ title: draft.title, blob }, kind === 'combined' ? undefined : { kind, blob })
  }
  const discard = async (draft: Draft) => {
    if (!confirm('Delete this draft and all of its local sources? This cannot be undone.')) return
    await clearDraft(draft.id, scope)
    setDraftList((currentList) => currentList.filter((item) => item.id !== draft.id))
  }
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {draftList.map((draft) => (
        <LocalRecording
          key={draft.id}
          title={draft.title}
          description="Recording interrupted. The last few seconds may be missing. Saved on this device only."
          trackList={draft.trackList}
          onSave={(kind) => void save(draft, kind).catch(report)}
          onDiscard={isOffline ? undefined : () => void discard(draft).catch(report)}
        />
      ))}
    </>
  )
}
