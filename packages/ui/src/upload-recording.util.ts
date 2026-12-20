import { ApiError, beginUpload, sendPart } from '@asyncvideo/api-client'
import { CHUNK_SIZE } from '@asyncvideo/contracts/upload.constants'
import { sourceFormat, type SourceKind } from '@asyncvideo/contracts/original.model'
import type { CaptureReport } from './capture-report.interface'
import type { RecordedSource } from './recorded-source.interface'

export interface Pending extends Partial<CaptureReport> {
  id: string
  title: string
  blob: Blob
  scope: string
  isTranscribing: boolean
  originalList?: RecordedSource[]
}

export const fileFormat = (blob: Blob) => sourceFormat.parse(blob.type.split(';')[0].split('/')[1])

export const uploadRecording = async (
  job: Pending,
  owner: string,
  progress: (value: string) => void,
  isActive: () => boolean,
) => {
  const { id, title, blob, originalList = [] } = job
  const fileList = originalList.map((item) => ({
    kind: item.kind,
    size: item.blob.size,
    format: fileFormat(item.blob),
  }))
  const video = await beginUpload({
    id,
    title,
    owner,
    size: blob.size,
    ...(fileList.length && { originalList: fileList }),
  })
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
    if (
      !reservation ||
      reservation.size !== item.blob.size ||
      reservation.format !== fileFormat(item.blob)
    )
      throw new ApiError(400, 'Source reservation changed. Your files are saved locally.')
    await append(item.blob, reservation.received, item.kind)
  }
  return video
}
