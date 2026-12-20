import { recordingTrackList } from './draft.util'
import { recordingStore } from './recording-store.util'

export const offlineCopies = async (scope: string) => {
  const db = await recordingStore()
  const jobList = await db.getAllFromIndex('outbox', 'scope', scope)
  return jobList.flatMap((job) => {
    const trackList = recordingTrackList.filter((track) =>
      track === 'combined'
        ? job.blob.size > 0
        : job.originalList?.some(({ kind, blob }) => kind === track && blob.size > 0),
    )
    return trackList.length ? [{ job, trackList }] : []
  })
}
