import type { CaptureReport } from './capture-report.interface'
import { durationWarning } from './duration-warning.util'
import { desktop } from '@asyncvideo/api-client/desktop'
import { api, ApiError, copy, message, watchPath } from '@asyncvideo/api-client'
import { CHUNK_SIZE } from '@asyncvideo/contracts/upload.constants'
import { userSchema } from '@asyncvideo/contracts/user.model'
import { videoSchema } from '@asyncvideo/contracts/video.model'
import { openDB } from 'idb'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { fileFormat, uploadRecording, type Pending } from './upload-recording.util'
import type { RecordedSource } from './recorded-source.interface'
const local = openDB('asyncvideo', 1, {
  upgrade(db) {
    db.createObjectStore('outbox', { keyPath: 'id' }).createIndex('scope', 'scope')
  },
})
let speech = Promise.resolve()
const captions = async (job: Pending) => {
  if (!desktop) return
  for (let start = 0; start < job.blob.size; start += CHUNK_SIZE) {
    await desktop.transcribe(
      new Uint8Array(await job.blob.slice(start, start + CHUNK_SIZE).arrayBuffer()),
    )
  }
  const text = await desktop.transcribe()
  const { server } = await desktop.state()
  const me = userSchema.parse(await api('/me'))
  if (server + '#' + me.id !== job.scope) throw Error('Connection changed')
  await api('/videos/' + job.id + '/captions', 'PUT', { text })
}

export const useOutbox = (
  server: string,
  owner: string,
  refresh: () => void,
  notify: (s: string) => void,
) => {
  const scope = server + '#' + owner
  const [pendingList, setPending] = useState<Pending[]>([])
  const [progress, setProgress] = useState<Record<string, string>>({})
  const running = useRef(new Set<string>())
  const mounted = useRef(true)
  const update = (id: string, label: string) => setProgress((current) => ({ ...current, [id]: label }))

  const remove = async (id: string) => {
    await (await local).delete('outbox', id)
    setPending((itemList) => itemList.filter((item) => item.id !== id))
  }
  const upload = async (job: Pending) => {
    const { id } = job
    if (job.warning || running.current.has(id) || !mounted.current) return
    running.current.add(id)
    const path = '/videos/' + id
    update(id, 'Connecting…')
    let isRetryable = false
    try {
      if (!navigator.onLine) throw Error('Offline')
      let video = await uploadRecording(
        job,
        owner,
        (label) => update(id, label),
        () => mounted.current,
      )
      if (!mounted.current) return
      update(id, 'Processing video…')
      refresh()
      while (mounted.current) {
        video = videoSchema.parse(await api(path))
        if (video.status === 'failed') {
          update(id, 'Failed to process video')
          return
        }
        if (video.status === 'ready') break
        await new Promise((resolve) => setTimeout(resolve, 2000))
      }
      if (!mounted.current) return
      const warning = durationWarning(job.expectedSeconds, video.duration)
      if (warning) {
        const held = { ...job, warning }
        setPending((itemList) => itemList.map((item) => (item.id === id ? held : item)))
        try {
          await (await local).put('outbox', held)
        } catch {
          notify('Could not save the duration warning. Download your local files now.')
        }
        refresh()
        return
      }
      if (job.isTranscribing) {
        notify('Creating captions on this device…')
        speech = speech
          .then(() => captions(job))
          .then(() => {
            notify('Captions added')
            refresh()
          })
          .catch(() => notify('Caption generation failed. Your recording is playable.'))
      }
      if (video.access !== 'private') {
        try {
          await copy(server + watchPath(video))
          notify('Video ready. Link copied!')
        } catch {
          notify('Video ready. Use Copy link to share it.')
        }
      }
      await remove(id)
      refresh()
    } catch (error) {
      isRetryable = !(error instanceof ApiError) || error.status >= 500 || error.status === 409
      update(id, isRetryable ? 'Offline · retrying shortly' : message(error))
    } finally {
      running.current.delete(id)
      if (isRetryable)
        window.setTimeout(() => void resume(id).catch((error) => notify(message(error))), 15000)
    }
  }
  const resume = async (id: string) => {
    if (!mounted.current) return
    const job = await (await local).get('outbox', id)
    if (job?.scope === scope) void upload(job)
  }
  const restoreJob = useEffectEvent((job: Pending) => void upload(job))
  const restoreFailed = useEffectEvent(() => notify('Local upload storage is unavailable'))
  useEffect(() => {
    mounted.current = true
    const restore = async () => {
      const jobList: Pending[] = await (await local).getAllFromIndex('outbox', 'scope', scope)
      if (!mounted.current) return
      setPending(jobList)
      jobList.forEach((job) => restoreJob(job))
    }
    const reconnect = () => void restore().catch(restoreFailed)
    reconnect()
    window.addEventListener('online', reconnect)
    return () => {
      mounted.current = false
      window.removeEventListener('online', reconnect)
    }
  }, [scope])
  const enqueue = async (
    blob: Blob,
    title: string,
    isTranscribing = false,
    originalList: RecordedSource[] = [],
    report?: CaptureReport,
  ) => {
    if (!blob.size && !originalList.length) throw Error('The recording is empty. Nothing was uploaded.')
    const job: Pending = {
      id: crypto.randomUUID(),
      title,
      blob,
      scope,
      isTranscribing,
      originalList,
      expectedSeconds: report?.expectedSeconds,
      warning:
        report?.warning && report.warning + ' Nothing uploaded. Save the available files locally.',
    }
    try {
      await (await local).put('outbox', job)
      void navigator.storage
        .persist?.()
        .catch(() => notify('The upload is saved locally, but this profile may clear temporary data.'))
    } catch {
      if (blob.size) download(job)
      originalList.forEach((source) => download(job, source))
      throw Error('Local storage is full. A backup download was requested.')
    }
    setPending((itemList) => [job, ...itemList])
    void upload(job)
  }
  const retry = async (job: Pending) => {
    try {
      if (progress[job.id]?.startsWith('Failed to process'))
        await api('/videos/' + job.id + '/retry', 'POST')
      await upload(job)
    } catch (e) {
      notify(message(e))
    }
  }
  return { enqueue, pendingList, progress, retry, remove }
}

export const download = (job: Pending, source?: RecordedSource) => {
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(source?.blob ?? job.blob)
  anchor.download = source
    ? job.title + '-' + source.kind + '.' + fileFormat(source.blob)
    : job.title + (job.blob.type.includes('mp4') ? '.mp4' : '.webm')
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(anchor.href), 60000)
}
