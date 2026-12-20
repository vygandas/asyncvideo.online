import type { CaptureReport } from './capture-report.interface'
import type { DraftTrack } from './draft.interface'
import { startDraft } from './draft.util'
import { recordingClock } from './recording-clock.util'
import { sourceKind, type SourceKind } from '@asyncvideo/contracts/original.model'
import type { RecordedSource } from './recorded-source.interface'

type SourceTracks = Partial<Record<SourceKind, MediaStreamTrack>>
export type CaptureBytes = Partial<Record<DraftTrack, number>>
interface SessionOptions {
  scope: string
  title: string
  combined: MediaStream
  originals: SourceTracks
  bitrate: number
  finish: (video: Blob, originalList: RecordedSource[], report: CaptureReport) => Promise<void>
}

const encoder = <T extends DraftTrack>(stream: MediaStream, bitrate: number, kind: T) => {
  const isVideo = stream.getVideoTracks().length > 0
  const mimeList = isVideo
    ? [
        stream.getAudioTracks().length ? 'video/webm;codecs=vp8,opus' : 'video/webm;codecs=vp8',
        'video/webm',
        'video/mp4',
      ]
    : [
        'audio/webm;codecs=pcm',
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ]
  const mimeType = mimeList.find((type) => MediaRecorder.isTypeSupported(type))
  if (!mimeType)
    throw Error('This device cannot encode the selected tracks. Try recording without separate sources.')
  const recorder = new MediaRecorder(stream, {
    mimeType,
    ...(isVideo ? { videoBitsPerSecond: bitrate } : {}),
  })
  const chunkList: Blob[] = []
  const done = new Promise<Blob>((resolve) => {
    recorder.addEventListener(
      'stop',
      () => resolve(new Blob(chunkList, { type: recorder.mimeType || mimeType })),
      { once: true },
    )
  })
  return { recorder, done, kind, chunkList, mimeType }
}

export const recordSession = async ({
  combined,
  originals,
  bitrate,
  finish,
  scope,
  title,
}: SessionOptions) => {
  const main = encoder(combined, bitrate, 'combined')
  const fileList = Object.entries(originals).map(([kind, track]) =>
    encoder(new MediaStream([track]), bitrate, sourceKind.parse(kind)),
  )
  const recorderList = [main.recorder, ...fileList.map((file) => file.recorder)]

  const draft = await startDraft(scope, title)
  let bytes: CaptureBytes = {}
  const clock = recordingClock()
  let warning: string | undefined
  let isStopping = false
  const flag = (reason: string) => {
    warning ??= reason
  }
  const stop = (reason?: string) => {
    if (isStopping) return
    isStopping = true
    if (reason) flag(reason)
    clock.pause()
    for (const recorder of recorderList) if (recorder.state !== 'inactive') recorder.stop()
  }
  const storageFailure = () => {
    flag('Recording stopped because local storage failed. Some footage may be missing.')
    stop()
  }
  try {
    if (combined.getVideoTracks()[0]?.readyState !== 'live') throw Error('Screen sharing ended')
    for (const { recorder, kind, chunkList, mimeType } of [main, ...fileList]) {
      recorder.ondataavailable = ({ data }) => {
        if (!data.size) return
        const chunk = data.type ? data : new Blob([data], { type: recorder.mimeType || mimeType })
        chunkList.push(chunk)
        bytes = { ...bytes, [kind]: (bytes[kind] ?? 0) + chunk.size }
        draft.append(kind, chunk, storageFailure)
      }
      recorder.onerror = () => {
        flag('An encoder failed. Some footage may be missing.')
        if (recorder === main.recorder) stop()
      }
      recorder.start(1000)
    }
  } catch (reason) {
    stop()
    draft.release()
    throw reason
  }
  for (const file of fileList) {
    file.recorder.onstop = () => {
      if (!isStopping) flag('The ' + file.kind + ' recording ended early.')
    }
  }
  main.recorder.onstop = async () => {
    stop('The video encoder stopped unexpectedly.')
    const originalList = await Promise.all(
      fileList.map(async (file) => ({ kind: file.kind, blob: await file.done })),
    )
    const savedList = originalList.filter((item) => item.blob.size > 0)
    const blob = await main.done
    if (savedList.length !== fileList.length || !blob.size) flag('An encoder produced an empty file.')
    await draft.flush()
    try {
      await finish(blob, savedList, { expectedSeconds: clock.seconds(), warning, draftId: draft.id })
    } finally {
      draft.release()
    }
  }
  return {
    get state() {
      return main.recorder.state
    },
    get bytes() {
      return bytes
    },
    seconds: clock.seconds,
    pause: () => {
      for (const recorder of recorderList) if (recorder.state === 'recording') recorder.pause()
      clock.pause()
    },
    resume: () => {
      for (const recorder of recorderList) if (recorder.state === 'paused') recorder.resume()
      clock.resume()
    },
    stop,
    flag,
  }
}
