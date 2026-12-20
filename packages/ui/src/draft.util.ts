import { sourceKind } from '@asyncvideo/contracts/original.model'
import type { Draft, DraftTrack } from './draft.interface'
import { recoverWebm } from './recover-webm.util'
import { recordingStore } from './recording-store.util'

const lockName = (id: string) => 'asyncvideo-recording-' + id
export const recordingTrackList: DraftTrack[] = ['combined', ...sourceKind.options]

const acquire = (id: string) =>
  new Promise<() => void>((resolve, reject) => {
    void navigator.locks
      .request(lockName(id), () => new Promise<void>((release) => resolve(release)))
      .catch(reject)
  })

export const startDraft = async (scope: string, title: string) => {
  const db = await recordingStore()
  const draft: Draft = { id: crypto.randomUUID(), scope, title, trackList: [] }
  const release = await acquire(draft.id)
  let sequence = 0
  let queued = Promise.resolve()
  let isFailed = false
  const append = (track: DraftTrack, blob: Blob, onFailure: () => void) => {
    queued = queued
      .then(async () => {
        if (isFailed) return
        const tx = db.transaction(['drafts', 'chunks'], 'readwrite', { durability: 'strict' })
        const isFirst = !draft.trackList.includes(track)
        if (isFirst)
          draft.trackList = recordingTrackList.filter(
            (item) => item === track || draft.trackList.includes(item),
          )
        await Promise.all([
          isFirst && tx.objectStore('drafts').put(draft),
          tx.objectStore('chunks').add(blob, [draft.id, track, sequence++]),
          tx.done,
        ])
      })
      .catch(() => {
        isFailed = true
        onFailure()
      })
  }
  return { id: draft.id, append, flush: () => queued, release }
}

export const interruptedDrafts = async (scope: string) => {
  const db = await recordingStore()
  const keyList = await db.getAllKeysFromIndex('drafts', 'scope', scope)
  const draftList = await Promise.all(
    keyList.map((id) =>
      navigator.locks.request(lockName(id), { ifAvailable: true }, async (lock) => {
        if (!lock) return
        const draft = await db.get('drafts', id)
        if (draft?.scope === scope) return draft
      }),
    ),
  )
  return draftList.filter((item) => item !== undefined)
}

export const readTrack = async ({ id }: Draft, track: DraftTrack) => {
  const db = await recordingStore()
  const key = IDBKeyRange.bound([id, track], [id, track, Infinity])
  const chunkList = await db.getAll('chunks', key)
  if (!chunkList.length) throw Error('This recording is no longer available on this device.')
  return recoverWebm(new Blob(chunkList, { type: chunkList[0].type }))
}
