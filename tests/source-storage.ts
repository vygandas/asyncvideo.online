import { CHUNK_SIZE } from '@asyncvideo/contracts/upload.constants'
import { videoSchema } from '@asyncvideo/contracts/video.model'
import assert from 'node:assert/strict'
import { db } from '@asyncvideo/core'
import { setTimeout as delay } from 'node:timers/promises'

type Request = (
  path: string,
  method?: string,
  auth?: string,
  data?: unknown,
  status?: number,
) => Promise<Response>
export const checkSourceStorage = async (
  request: Request,
  key: string,
  admin: string,
  source: Buffer,
  schema: string,
) => {
  const id = crypto.randomUUID()
  const path = 'videos/' + id + '/originals/'
  const screen = { kind: 'screen', format: 'webm', size: source.length }
  const audio = { kind: 'desktop', format: 'webm', size: 4 }
  const payload = { id, title: 'Source storage', size: 10, originalList: [screen, audio] }
  await request('videos', 'POST', key, { ...payload, originalList: [screen, screen] }, 400)
  await request(
    'videos',
    'POST',
    key,
    { ...payload, originalList: [{ ...screen, size: 100000000000 }] },
    413,
  )
  const limit = 256 * 1048576
  const full = {
    ...payload,
    id: crypto.randomUUID(),
    size: limit,
    originalList: [{ ...screen, size: limit }],
  }
  await request('videos', 'POST', key, { ...full, originalList: [...full.originalList, audio] }, 413)
  await request('videos', 'POST', key, full)
  await request('videos', 'POST', key, payload, 413)
  await request('videos/' + full.id, 'DELETE', key)
  const begin = async () =>
    videoSchema.parse(await (await request('videos', 'POST', key, payload)).json())
  const upload = await begin()
  assert.equal(upload.originalList?.length, 2)
  await request('videos', 'POST', key, { ...payload, originalList: [screen] }, 409)
  const part = path + 'screen/parts/'
  await request(part + '0', 'PUT', admin, source.subarray(0, CHUNK_SIZE), 404)
  await request(part + '0', 'PUT', key, source.subarray(0, 3), 400)
  await request(path + 'camera/parts/0', 'PUT', key, Buffer.alloc(1), 404)
  await request(part + '0', 'PUT', key, source.subarray(0, CHUNK_SIZE))
  await request(path + 'screen', 'GET', key, undefined, 404)
  await request(part + '0', 'PUT', key, source.subarray(0, CHUNK_SIZE), 409)
  const sample = Buffer.from('test')
  await request(path + 'desktop/parts/0', 'PUT', key, sample)
  const resumed = await begin()
  assert.deepEqual(
    resumed.originalList?.map((item) => item.received),
    [CHUNK_SIZE, 4],
  )
  for (let offset = CHUNK_SIZE; offset < source.length; offset += CHUNK_SIZE)
    await request(part + offset, 'PUT', key, source.subarray(offset, offset + CHUNK_SIZE))
  const result = await request(path + 'screen', 'GET', key)
  assert.match(result.headers.get('content-disposition') || '', /attachment;.*-screen.webm/)
  assert.deepEqual(Buffer.from(await result.arrayBuffer()), source)
  assert.deepEqual(
    Buffer.from(await (await request(path + 'desktop', 'GET', key)).arrayBuffer()),
    sample,
  )
  await request(path + 'screen', 'GET', '', undefined, 401)
  await request(path + 'screen', 'GET', admin, undefined, 404)
  await request(path + 'invalid', 'GET', key, undefined, 400)
  await request('videos/' + id, 'DELETE', key)
  await request(path + 'screen', 'GET', key, undefined, 404)
  for (let i = 0; i < 60; i++) {
    const item = await db.query('SELECT id FROM "' + schema + '".videos WHERE id=$1', [id])
    if (!item.rowCount) return
    await delay(100)
  }
  assert.fail('Deleted video was not purged')
}
