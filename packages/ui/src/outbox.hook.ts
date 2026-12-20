import type { CaptureReport } from './capture-report.interface'
import { durationWarning } from './duration-warning.util'
import { desktop } from '@asyncvideo/api-client/desktop'
import { api, ApiError, copy, message, watchPath } from '@asyncvideo/api-client'
import { emptySchema } from '@asyncvideo/contracts/response.schema'
import { checkMedia } from '@asyncvideo/api-client/check-media'
import { CHUNK_SIZE } from '@asyncvideo/contracts/upload.constants'
import { userSchema } from '@asyncvideo/contracts/user.model'
import { videoSchema } from '@asyncvideo/contracts/video.model'
import { recordingStore, saveRecording } from './recording-store.util'
import { recordingScope } from './recording-scope.util'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { fileFormat, isComplete, uploadRecording, type Pending } from './upload-recording.util'
import type { RecordedSource } from './recorded-source.interface'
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
  if (recordingScope(server, me.id) !== job.scope) throw Error('Connection changed')
  await api('/videos/' + job.id + '/captions', 'PUT', { text })
}

export const useOutbox = (
  server: string,
  owner: string,
  refresh: () => void,
  notify: (s: string) => void,
) => {
  const scope = recordingScope(server, owner)
  const [isRestoring, setRestoring] = useState(true)
  const [captionCount, setCaptionCount] = useState(0)
  const [pendingList, setPending] = useState<Pending[]>([])
  const [progress, setProgress] = useState<Record<string, string>>({})
  const running = useRef(new Set<string>())
  const mounted = useRef(true)
  const update = (id: string, label: string) => setProgress((current) => ({ ...current, [id]: label }))

  const forget = (id: string) => setPending((itemList) => itemList.filter((item) => item.id !== id))
  const remove = async (id: string) => {
    await (await recordingStore()).delete('outbox', id)
    forget(id)
  }
  const replace = (job: Pending) =>
    setPending((itemList) => itemList.map((item) => (item.id === job.id ? job : item)))
  const persist = async (job: Pending) => {
    const tx = (await recordingStore()).transaction('outbox', 'readwrite', { durability: 'strict' })
    if (!(await tx.store.getKey(job.id))) throw Error('Local recording removed')
    await Promise.all([tx.store.put(job), tx.done])
  }
  const hold = async (job: Pending, warning: string) => {
    const held = { ...job, warning }
    replace(held)
    try {
      await persist(held)
    } catch {
      notify('Could not save this warning. Download your local files now.')
    }
    refresh()
  }
  const transfer = async (job: Pending, isRetry: boolean) => {
    const { id } = job
    const path = '/videos/' + id
    let isRetryable = false
    let isVerifying = false
    try {
      if (!navigator.onLine) throw Error('Offline')
      if (isRetry) await api(path + '/retry', 'POST')
      let video = await uploadRecording(
        job,
        owner,
        (label) => update(id, label),
        () => mounted.current,
        async () => {
          job.isReserved = true
          await persist(job)
        },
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
      if (warning) return await hold(job, warning)
      isVerifying = true
      update(id, 'Checking playback…')
      if (!isComplete(job, video)) throw Error('Source files are incomplete')
      await checkMedia(video)
      const current = videoSchema.parse(await api(path))
      if (
        current.status !== 'ready' ||
        current.token !== video.token ||
        current.access !== video.access ||
        current.duration !== video.duration ||
        !isComplete(job, current)
      )
        throw Error('Video changed during verification')
      if (!mounted.current) return
      isVerifying = false
      if (job.isTranscribing) {
        notify('Creating captions on this device…')
        setCaptionCount((count) => count + 1)
        speech = speech
          .then(() => captions(job))
          .then(() => {
            notify('Captions added')
            refresh()
          })
          .catch(() => notify('Caption generation failed. Your recording is playable.'))
          .finally(() => setCaptionCount((count) => count - 1))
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
      if (
        error instanceof ApiError &&
        (error.status === 410 || (error.status === 404 && job.isReserved !== false))
      )
        return await hold(
          job,
          'Server copy deleted or unavailable. Upload stopped. Save your files locally before starting a new upload.',
        )
      if (isVerifying) {
        isRetryable = true
        update(id, 'Could not verify playback or sources. Local files kept. Retrying shortly.')
        return
      }
      isRetryable = !(error instanceof ApiError) || error.status >= 500 || error.status === 409
      update(id, isRetryable ? 'Offline · retrying shortly' : message(error))
    } finally {
      if (isRetryable) window.setTimeout(() => void resume(id), 15000)
    }
  }
  const resume = async (id: string, isRetry = false) => {
    if (!mounted.current || running.current.has(id)) return
    running.current.add(id)
    update(id, 'Connecting…')
    try {
      await navigator.locks.request('asyncvideo-upload-' + id, async () => {
        if (!mounted.current) return
        const job = await (await recordingStore()).get('outbox', id)
        if (!job || job.scope !== scope) return forget(id)
        if (job.warning) return replace(job)
        await transfer(job, isRetry)
      })
    } catch (error) {
      update(id, 'Could not open the saved recording. ' + message(error))
    } finally {
      running.current.delete(id)
    }
  }
  const restoreJob = useEffectEvent((job: Pending) => {
    if (!job.warning) void resume(job.id)
  })
  const restoreFailed = useEffectEvent((error: unknown) =>
    notify('Cannot load local uploads. ' + message(error)),
  )
  useEffect(() => {
    mounted.current = true
    const restore = async () => {
      const jobList = await (await recordingStore()).getAllFromIndex('outbox', 'scope', scope)
      if (!mounted.current) return
      setPending(jobList)
      jobList.forEach((job) => restoreJob(job))
    }
    const reconnect = () =>
      void restore()
        .catch(restoreFailed)
        .finally(() => setRestoring(false))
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
      isReserved: false,
      originalList,
      expectedSeconds: report?.expectedSeconds,
      warning:
        report?.warning && report.warning + ' Nothing uploaded. Save the available files locally.',
    }
    try {
      await saveRecording(job, report?.draftId)
      void navigator.storage
        .persist?.()
        .catch(() => notify('The upload is saved locally, but this profile may clear temporary data.'))
    } catch (reason) {
      if (blob.size) download(job)
      originalList.forEach((source) => download(job, source))
      throw Error('Could not save locally. A backup download was requested. ' + message(reason))
    }
    setPending((itemList) => [job, ...itemList])
    void resume(job.id)
  }
  const retry = (job: Pending) => resume(job.id, progress[job.id]?.startsWith('Failed to process'))
  const discard = (id: string) =>
    navigator.locks.request('asyncvideo-upload-' + id, { ifAvailable: true }, async (lock) => {
      if (!lock) throw Error('An upload is already in progress. Try again when it stops.')
      await remove(id)
    })
  const cancel = async (id: string) => {
    try {
      emptySchema.parse(await api('/videos/' + id + '/upload', 'DELETE'))
    } catch (reason) {
      if (!(reason instanceof ApiError) || reason.status !== 410) {
        refresh()
        throw reason
      }
    }
    refresh()
    await navigator.locks.request('asyncvideo-upload-' + id, async () => {
      const job = await (await recordingStore()).get('outbox', id)
      if (!job || job.scope !== scope) return forget(id)
      await hold(job, 'Server upload cancelled. Your local files are still available to save.')
    })
  }
  const isBusy = isRestoring || captionCount > 0 || pendingList.some((job) => !job.warning)
  return { enqueue, pendingList, progress, retry, remove: discard, scope, cancel, isBusy }
}

export const download = (job: Pick<Pending, 'title' | 'blob'>, source?: RecordedSource) => {
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(source?.blob ?? job.blob)
  anchor.download = source
    ? job.title + '-' + source.kind + '.' + fileFormat(source.blob)
    : job.title + (job.blob.type.includes('mp4') ? '.mp4' : '.webm')
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(anchor.href), 60000)
}
