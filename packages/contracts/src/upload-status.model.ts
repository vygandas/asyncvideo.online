import { z } from 'zod'
import { field } from './fields.schema.ts'

const count = z.number().int().nonnegative()

export const uploadStatusSchema = z
  .object({
    maxFileBytes: field(
      count.positive(),
      'Maximum file size',
      'Maximum bytes for each individual upload, including separate sources.',
      2147483648,
    ),
    quotaBytes: field(
      count.positive(),
      'Account quota',
      'Total bytes the authenticated account can reserve.',
      21474836480,
    ),
    usedBytes: field(
      count,
      'Reserved bytes',
      'Full combined and original file reservations, including unfinished uploads.',
      8388608,
    ),
    availableBytes: field(
      count,
      'Available bytes',
      'Remaining account quota for new reservations, floored at zero.',
      21466447872,
    ),
    queuedCount: field(
      count,
      'Pending recordings',
      'Recordings queued or processing for this account.',
      1,
    ),
    oldestQueuedSeconds: field(
      count,
      'Oldest pending age',
      'Seconds since the oldest pending recording entered the queue, or zero when empty.',
      17,
    ),
    workerAgeSeconds: field(
      count.nullable(),
      'Worker heartbeat age',
      'Seconds since the newest worker heartbeat across the deployment, or null when none is registered.',
      4,
    ),
    isStalled: field(
      z.boolean(),
      'Processing interrupted',
      'True when no worker has checked in recently or a processing lease for this account has expired.',
      false,
    ),
  })
  .meta({ title: 'Upload status', description: 'Account storage limits and processing availability.' })

export type UploadStatus = z.infer<typeof uploadStatusSchema>
