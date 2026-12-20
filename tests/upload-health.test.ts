import assert from 'node:assert/strict'
import test from 'node:test'
import { uploadHealth } from '../packages/ui/src/upload-health.util.ts'
import { uploadStatusSchema } from '@asyncvideo/contracts/upload-status.model'

const status = uploadStatusSchema.parse({
  maxFileBytes: 1000,
  quotaBytes: 2000,
  usedBytes: 500,
  availableBytes: 1500,
  queuedCount: 0,
  oldestQueuedSeconds: 0,
  workerAgeSeconds: 3,
  isStalled: false,
})

test('size warnings compare per-file and total captured bytes independently', () => {
  assert.equal(uploadHealth(status, { combined: 849, screen: 100 }).warning, undefined)
  assert.match(uploadHealth(status, { combined: 50, camera: 850 }).warning!, /file is close/)
  assert.match(
    uploadHealth(status, { combined: 600, screen: 600, microphone: 76 }).warning!,
    /close to filling/,
  )
  assert.match(uploadHealth(status, { combined: 800, screen: 701 }).warning!, /no longer fits/)
  assert.match(uploadHealth(status, { combined: 200, screen: 1001 }).warning!, /over the upload limit/)
  assert.match(
    uploadHealth({ ...status, availableBytes: 0, usedBytes: 2000 }).warning!,
    /Storage is full/,
  )
  assert.equal(
    uploadHealth(status, { combined: 235, screen: 444, desktop: 111 }).recorded,
    '790 B total · 444 B largest file',
  )
})

test('stalled processing exposes queue age and worker activity and clears on recovery', () => {
  const backlog = { ...status, queuedCount: 2, oldestQueuedSeconds: 65, isStalled: true }
  assert.match(uploadHealth(backlog).queue!, /01:05/)
  assert.match(uploadHealth({ ...backlog, workerAgeSeconds: null }).stall!, /No worker/)
  assert.match(uploadHealth({ ...backlog, workerAgeSeconds: 91 }).stall!, /01:31/)
  assert.equal(uploadHealth(status).stall, undefined)
  assert.equal(uploadHealth(status).queue, undefined)
})
