import { sourceKind, type SourceKind } from '@asyncvideo/contracts/original.model'
import type { RecordedSource } from './recorded-source.interface'

type SourceTracks = Partial<Record<SourceKind, MediaStreamTrack>>
interface SessionOptions {
  combined: MediaStream
  originals: SourceTracks
  bitrate: number
  finish: (video: Blob, originalList: RecordedSource[], isIncomplete: boolean) => Promise<void>
}

const encoder = (stream: MediaStream, bitrate: number) => {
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
  recorder.ondataavailable = (event) => {
    if (event.data.size) chunkList.push(event.data)
  }
  const done = new Promise<Blob>((resolve) => {
    recorder.addEventListener(
      'stop',
      () => resolve(new Blob(chunkList, { type: recorder.mimeType || mimeType })),
      { once: true },
    )
  })
  return { recorder, done }
}

export const recordSession = ({ combined, originals, bitrate, finish }: SessionOptions) => {
  const main = encoder(combined, bitrate)
  const fileList = Object.entries(originals).map(([kind, track]) => ({
    kind: sourceKind.parse(kind),
    ...encoder(new MediaStream([track]), bitrate),
  }))
  const recorderList = [main.recorder, ...fileList.map((file) => file.recorder)]
  let isIncomplete = false
  const stop = () => {
    for (const recorder of recorderList) if (recorder.state !== 'inactive') recorder.stop()
  }
  try {
    for (const recorder of recorderList) {
      recorder.onerror = () => {
        isIncomplete = true
        stop()
      }
      recorder.start(1000)
    }
  } catch (reason) {
    stop()
    throw reason
  }
  main.recorder.onstop = async () => {
    stop()
    const originalList = await Promise.all(
      fileList.map(async (file) => ({ kind: file.kind, blob: await file.done })),
    )
    const savedList = originalList.filter((item) => item.blob.size > 0)
    const isScreenSaved = savedList.some((item) => item.kind === 'screen')
    await finish(
      await main.done,
      isScreenSaved ? savedList : [],
      isIncomplete || savedList.length !== fileList.length,
    )
  }
  return {
    get state() {
      return main.recorder.state
    },
    pause: () => {
      for (const recorder of recorderList) if (recorder.state === 'recording') recorder.pause()
    },
    resume: () => {
      for (const recorder of recorderList) if (recorder.state === 'paused') recorder.resume()
    },
    stop,
  }
}
