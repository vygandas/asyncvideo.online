import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Draft, DraftTrack } from './draft.interface'
import type { Pending } from './upload-recording.util'

type ScopeIndex = { scope: string }
type ScopedStore<T> = { key: string; value: T; indexes: ScopeIndex }
type ChunkStore = { key: [string, DraftTrack, number]; value: Blob }
interface RecordingStore extends DBSchema {
  outbox: ScopedStore<Pending>
  drafts: ScopedStore<Draft>
  chunks: ChunkStore
}
let database: Promise<IDBPDatabase<RecordingStore>> | undefined

export const recordingStore = () => {
  database ??= new Promise<IDBPDatabase<RecordingStore>>((resolve, reject) => {
    void openDB<RecordingStore>('asyncvideo', 2, {
      upgrade(db, version) {
        if (version < 1) db.createObjectStore('outbox', { keyPath: 'id' }).createIndex('scope', 'scope')
        db.createObjectStore('drafts', { keyPath: 'id' }).createIndex('scope', 'scope')
        db.createObjectStore('chunks')
      },
      blocked() {
        reject(Error('Close other Asyncvideo tabs and reload to upgrade local recording storage.'))
      },
      blocking(eventVersion, nextVersion, event) {
        if (event.target instanceof IDBDatabase) event.target.close()
        database = undefined
      },
      terminated() {
        database = undefined
      },
    }).then(resolve, reject)
  })
  return database
}

export const saveRecording = async (job: Pending, draftId?: string) => {
  const db = await recordingStore()
  if (!draftId) return db.put('outbox', job)
  await clearDraft(draftId, job.scope, job)
}

export const clearDraft = async (id: string, scope: string, job?: Pending) => {
  const db = await recordingStore()
  const tx = db.transaction(['drafts', 'chunks', 'outbox'], 'readwrite', { durability: 'strict' })
  const draft = await tx.objectStore('drafts').get(id)
  if (draft && draft.scope !== scope) throw Error('This recording belongs to another account.')
  await Promise.all([
    job && tx.objectStore('outbox').put(job),
    tx.objectStore('drafts').delete(id),
    tx.objectStore('chunks').delete(IDBKeyRange.bound([id], [id, []])),
    tx.done,
  ])
}
