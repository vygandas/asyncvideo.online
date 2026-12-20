import { uploadStatusSchema, type UploadStatus } from '@asyncvideo/contracts/upload-status.model'
import { db, settings } from '@asyncvideo/core'
import { queryText } from '@asyncvideo/core/query'

const quota = queryText(new URL('./sql/quota.sql', import.meta.url))
export const maxFileBytes = settings.MAX_UPLOAD_MB * 1048576
const quotaBytes = settings.USER_QUOTA_MB * 1048576

interface Usage extends Pick<
  UploadStatus,
  'usedBytes' | 'queuedCount' | 'oldestQueuedSeconds' | 'workerAgeSeconds'
> {
  isLeaseExpired: boolean
}

export const uploadStatus = async (owner: string, client: Pick<typeof db, 'query'> = db) => {
  const {
    rows: [{ usedBytes, queuedCount, oldestQueuedSeconds, workerAgeSeconds, isLeaseExpired }],
  } = await client.query<Usage>(quota, [owner])
  return uploadStatusSchema.parse({
    maxFileBytes,
    quotaBytes,
    usedBytes,
    availableBytes: Math.max(0, quotaBytes - usedBytes),
    queuedCount,
    oldestQueuedSeconds,
    workerAgeSeconds,
    isStalled: workerAgeSeconds === null || workerAgeSeconds > 45 || isLeaseExpired,
  })
}
