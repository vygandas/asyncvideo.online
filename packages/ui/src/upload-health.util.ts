import { time } from '@asyncvideo/api-client/format'
import type { UploadStatus } from '@asyncvideo/contracts/upload-status.model'
import { fileSize } from './file-size.util'
import type { CaptureBytes } from './record-session.util'

const warning = (status: UploadStatus, largest: number, total: number) => {
  if (!status.availableBytes) return 'Storage is full. Free space on the server before uploading.'
  if (largest > status.maxFileBytes)
    return 'A file is over the upload limit. Save your recording locally after stopping.'
  if (total > status.availableBytes)
    return 'This recording no longer fits. Save it locally and free space on the server.'
  if (largest >= status.maxFileBytes * 0.85)
    return 'A file is close to the upload limit. Stop soon and start a new recording.'
  if (total >= status.availableBytes * 0.85)
    return 'This recording is close to filling your storage. Stop soon or free space on the server.'
}

export const uploadHealth = (status: UploadStatus, bytes?: CaptureBytes) => {
  const sizeList = Object.values(bytes ?? {})
  const total = sizeList.reduce((sum, size) => sum + size, 0)
  const largest = Math.max(0, ...sizeList)
  const available = fileSize(status.availableBytes) + ' of ' + fileSize(status.quotaBytes) + ' free'
  const limit = fileSize(status.maxFileBytes) + ' per file'
  const recorded =
    sizeList.length > 1
      ? fileSize(total) + ' total · ' + fileSize(largest) + ' largest file'
      : fileSize(total) + ' recorded'
  const queue = status.queuedCount
    ? status.queuedCount + ' processing or waiting · oldest ' + time(status.oldestQueuedSeconds)
    : undefined
  const heartbeat =
    status.workerAgeSeconds === null
      ? 'No worker has checked in.'
      : 'Last worker check-in ' + time(status.workerAgeSeconds) + ' ago.'
  return {
    storage: available + ' · ' + limit,
    recorded: bytes ? recorded : undefined,
    warning: warning(status, largest, total),
    queue,
    stall: status.isStalled
      ? 'Processing delayed. ' +
        heartbeat +
        ' Ask an admin to check the worker. No need to upload again.'
      : undefined,
  }
}
