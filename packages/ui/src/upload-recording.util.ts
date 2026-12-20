import { videoSchema, type Video } from '@asyncvideo/contracts/video.model'
import { api, ApiError, beginUpload, sendPart } from '@asyncvideo/api-client'
import { CHUNK_SIZE } from '@asyncvideo/contracts/upload.constants'
import { sourceFormat, type SourceKind, type Original } from '@asyncvideo/contracts/original.model'
import type { CaptureReport } from './capture-report.interface'
import type { RecordedSource } from './recorded-source.interface'

export interface Pending extends Partial<CaptureReport> {
  id: string
  title: string
  blob: Blob
  scope: string
  isTranscribing: boolean
  isReserved?: boolean
  originalList?: RecordedSource[]
}

export const fileFormat = (blob: Blob) => sourceFormat.parse(blob.type.split(';')[0].split('/')[1])

const matchesSource = (file: Original | undefined, source: RecordedSource) =>
  file?.size === source.blob.size && file.format === fileFormat(source.blob)

export const isComplete = (job: Pending, video: Video) => {
  if (video.id !== job.id || video.size !== job.blob.size || video.received !== video.size) return false
  return (job.originalList ?? []).every((source) => {
    const file = video.originalList?.find((item) => item.kind === source.kind)
    return file && matchesSource(file, source) && file.received === file.size
  })
}

export const uploadRecording = async (
  job: Pending,
  owner: string,
  progress: (value: string) => void,
  isActive: () => boolean,
  reserved: () => Promise<void>,
) => {
  const { id, title, blob, originalList = [] } = job
  const fileList = originalList.map((item) => ({
    kind: item.kind,
    size: item.blob.size,
    format: fileFormat(item.blob),
  }))
  const video =
    job.isReserved !== false
      ? videoSchema.parse(await api('/videos/' + id))
      : await beginUpload({
          id,
          title,
          owner,
          size: blob.size,
          ...(fileList.length && { originalList: fileList }),
        })
  if (video.id !== id || video.size !== blob.size || video.received > video.size)
    throw new ApiError(400, 'Upload reservation changed. Your files are saved locally.')
  if (job.isReserved === false) await reserved()
  const append = async (data: Blob, received: number, kind?: SourceKind) => {
    for (let offset = received; offset < data.size; offset += CHUNK_SIZE) {
      if (!isActive()) return
      progress('Uploading ' + (kind || 'video') + ' · ' + Math.floor((100 * offset) / data.size) + '%')
      const part = await data.slice(offset, offset + CHUNK_SIZE).arrayBuffer()
      await sendPart(id, offset, new Uint8Array(part), kind)
    }
  }
  if (fileList.length && !video.originalList?.length)
    throw new ApiError(
      400,
      'This server needs an update to store separate sources. Your files are saved locally.',
    )
  await append(blob, video.received)
  for (const item of originalList) {
    const reservation = video.originalList?.find((file) => file.kind === item.kind)
    if (!reservation || !matchesSource(reservation, item))
      throw new ApiError(400, 'Source reservation changed. Your files are saved locally.')
    await append(item.blob, reservation.received, item.kind)
  }
  return video
}
