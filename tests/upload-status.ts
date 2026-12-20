import { CHUNK_SIZE } from '@asyncvideo/contracts/upload.constants'
import { uploadStatusSchema } from '@asyncvideo/contracts/upload-status.model'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import type { TestRequest } from './test-request.type.ts'

export const readUploadStatus = async (request: TestRequest, auth: string) =>
  uploadStatusSchema.parse(await (await request('upload-status', 'GET', auth)).json())

export const checkCancellation = async (
  request: TestRequest,
  key: string,
  admin: string,
  source: Buffer,
) => {
  const quota = 512 * 1048576
  const payload = {
    id: crypto.randomUUID(),
    title: 'In progress',
    size: source.length,
    originalList: [{ kind: 'screen', format: 'mp4', size: source.length }],
  }
  const path = 'videos/' + payload.id
  const cancel = path + '/upload'
  const checkQuota = async (auth: string, reserved: number) => {
    const status = await readUploadStatus(request, auth)
    assert.equal(status.maxFileBytes, 256 * 1048576)
    assert.equal(status.quotaBytes, quota)
    assert.equal(status.usedBytes, reserved)
    assert.equal(status.availableBytes, quota - reserved)
    assert.equal(status.queuedCount, 0)
    assert.equal(status.oldestQueuedSeconds, 0)
  }
  await request('upload-status', 'GET', '', undefined, 401)
  await request(cancel, 'DELETE', key, undefined, 404)
  await checkQuota(key, 0)
  await request('videos', 'POST', key, payload)
  const block = source.subarray(0, CHUNK_SIZE)
  await request(path + '/parts/0', 'PUT', key, block)
  await request(path + '/originals/screen/parts/0', 'PUT', key, block)
  await request(cancel, 'DELETE', '', undefined, 401)
  await request(cancel, 'DELETE', admin, undefined, 404)
  await checkQuota(admin, 0)
  await checkQuota(key, source.length * 2)
  assert.deepEqual(await (await request(cancel, 'DELETE', key)).json(), {})
  await checkQuota(key, 0)
  await request(path, 'GET', key, undefined, 404)
  await request(cancel, 'DELETE', key, undefined, 410)
  await request('videos', 'POST', key, payload, 410)
  await request(path + '/parts/' + CHUNK_SIZE, 'PUT', key, block, 404)
  return payload
}

export const checkQueue = async (
  request: TestRequest,
  key: string,
  admin: string,
  origin: string,
  path: string,
) => {
  assert.equal((await fetch(origin + '/health')).status, 200)
  const video = await (await request(path, 'GET', key)).json()
  assert.equal(video.status, 'queued')
  assert.equal(video.received, video.size)
  await request(path + '/upload', 'DELETE', key, undefined, 409)
  const owner = await readUploadStatus(request, key)
  assert.equal(owner.isStalled, true)
  assert.equal(owner.workerAgeSeconds, null)
  assert.equal(owner.queuedCount, 1)
  assert.equal(owner.usedBytes, video.size)
  const other = await readUploadStatus(request, admin)
  assert.equal(other.queuedCount, 0)
  assert.equal(other.oldestQueuedSeconds, 0)
  assert.equal(other.usedBytes, 0)
  await delay(1100)
  const later = await readUploadStatus(request, key)
  assert.ok(later.oldestQueuedSeconds > owner.oldestQueuedSeconds)
}

export const checkLastPartRace = async (request: TestRequest, key: string, origin: string) => {
  const payload = { id: crypto.randomUUID(), title: 'Racing cancellation', size: 1 }
  const path = 'videos/' + payload.id
  await request('videos', 'POST', key, payload)
  const endpoint = origin + '/api/' + path
  const headers = { Authorization: 'Bearer ' + key }
  const [part, cancel] = await Promise.all([
    fetch(endpoint + '/parts/0', {
      method: 'PUT',
      headers: { ...headers, 'Content-Type': 'application/octet-stream' },
      body: new Uint8Array(1),
    }),
    fetch(endpoint + '/upload', { method: 'DELETE', headers }),
  ])
  if (part.ok) {
    assert.equal(cancel.status, 409)
    assert.equal((await (await request(path, 'GET', key)).json()).status, 'queued')
    await request(path, 'DELETE', key)
    return
  }
  assert.equal(part.status, 404)
  assert.equal(cancel.status, 200)
  await request('videos', 'POST', key, payload, 410)
}
