import type { Video } from '@asyncvideo/contracts/video.model'
import assert from 'node:assert/strict'
import { readdir, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { verifyPlayback } from '../packages/api-client/src/playback-check.util.ts'
import type { TestRequest } from './test-request.type.ts'

export const checkPlayback = async (request: TestRequest, key: string, video: Video, folder: string) => {
  let missing = ''
  const verify = () =>
    verifyPlayback(video.duration, async (asset) => {
      const response = await request(
        'watch/' + video.token + '/' + asset,
        'GET',
        '',
        undefined,
        asset === missing ? 404 : 200,
      )
      if (!response.ok) throw Error('Missing ' + asset)
      return new Uint8Array(await response.arrayBuffer())
    })
  await verify()
  if (process.env.RUN_S3) return
  const root = join(folder, video.id)
  const attempt = (await readdir(root)).find((name) => /^[a-f0-9-]{36}$/.test(name))
  assert.ok(attempt)
  for (const asset of ['index.m3u8', 'part00000.ts', 'part00002.ts']) {
    missing = asset
    const file = join(root, attempt, asset)
    await rename(file, file + '.hold')
    try {
      assert.equal((await (await request('videos/' + video.id, 'GET', key)).json()).status, 'ready')
      await assert.rejects(verify, { message: 'Missing ' + asset })
    } finally {
      await rename(file + '.hold', file)
    }
    missing = ''
    await verify()
  }
}
