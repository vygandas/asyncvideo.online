import { videoSchema } from '@asyncvideo/contracts/video.model'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { startTestApi } from './api-fixture.util.ts'
import { restorePostgres } from './restore-postgres.util.ts'

const freePort = async () => {
  const listener = createServer().listen(0, '127.0.0.1')
  await once(listener, 'listening')
  const address = listener.address()
  listener.close()
  await once(listener, 'close')
  if (!address || typeof address === 'string') throw Error('Missing local API port')
  return String(address.port)
}

test(
  'restore database and private media together, preserving access and playable links',
  { timeout: 90000 },
  async (t) => {
    const postgres = await restorePostgres(t)
    const root = await mkdtemp(join(tmpdir(), 'asyncvideo-restore-'))
    t.after(() => rm(root, { recursive: true, force: true }))
    const source = join(root, 'media')
    const recovered = join(root, 'restored')
    const archive = join(root, 'media.tar')
    await mkdir(source)
    await mkdir(recovered)
    const file = join(root, 'clip.mp4')
    execFileSync('ffmpeg', [
      '-loglevel',
      'error',
      '-f',
      'lavfi',
      '-i',
      'testsrc2=s=320x180:r=30',
      '-t',
      '6',
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      file,
    ])
    const data = await readFile(file)
    const port = await freePort()
    const origin = 'http://127.0.0.1:' + port
    const email = 'owner@example.test'
    const password = crypto.randomUUID()
    const common = { PATH: process.env.PATH, PUBLIC_URL: origin, HOST: '127.0.0.1', PORT: port }
    const original = startTestApi(
      {
        ...common,
        DATABASE_URL: postgres.source,
        DATA_DIR: source,
        ADMIN_EMAIL: email,
        ADMIN_PASSWORD: password,
      },
      1,
    )
    const payload = {
      id: crypto.randomUUID(),
      title: 'Restore rehearsal',
      size: data.length,
      originalList: [{ kind: 'screen', format: 'mp4', size: data.length }],
    }
    const retired = { id: crypto.randomUUID(), title: 'Removed before backup', size: 1 }
    const path = 'videos/' + payload.id
    const screen = path + '/originals/screen'
    const seed = async () => {
      const { request } = original
      await original.waitUntilReady()
      const auth = (await request('login', 'POST', '', { email, password })).headers
        .get('set-cookie')!
        .split(';')[0]
      const { key } = await (await request('keys', 'POST', auth, { name: 'Original uploader' })).json()
      await request('videos', 'POST', key, retired)
      await request('videos/' + retired.id, 'DELETE', key)
      await request('videos', 'POST', key, payload)
      await request(screen + '/parts/0', 'PUT', key, data)
      await request(path + '/parts/0', 'PUT', key, data)
      for (let i = 0; i < 100; i++) {
        const state = videoSchema.parse(await (await request(path, 'GET', key)).json())
        if (state.status === 'ready') {
          const revoked = 'watch/' + state.token
          await request(revoked)
          const updated = videoSchema.parse(
            await (await request(path, 'PATCH', key, { access: 'unlisted' })).json(),
          )
          const watch = 'watch/' + updated.token
          await request(revoked, 'GET', '', undefined, 404)
          await request(watch)
          return { key, revoked, watch }
        }
        assert.notEqual(state.status, 'failed')
        await delay(200)
      }
      assert.fail('Worker did not finish before backup')
    }
    const { key, watch, revoked } = await seed().finally(original.stop)
    execFileSync('tar', ['-C', source, '-cf', archive, '.'])
    const database = await postgres.restore(join(root, 'database.dump'))
    execFileSync('tar', ['-C', recovered, '-xf', archive])
    const restored = startTestApi({ ...common, DATABASE_URL: database, DATA_DIR: recovered }, 1)
    try {
      await restored.waitUntilReady()
      const { request } = restored
      assert.equal((await (await request(watch)).json()).title, payload.title)
      const playlist = await (await request(watch + '/index.m3u8')).text()
      assert.match(playlist, /part00001\.ts/)
      const progress = execFileSync(
        'ffmpeg',
        [
          '-loglevel',
          'error',
          '-xerror',
          '-i',
          origin + '/api/' + watch + '/index.m3u8',
          '-progress',
          'pipe:1',
          '-f',
          'null',
          '-',
        ],
        { encoding: 'utf8', timeout: 15000 },
      )
      assert.match(progress, /^frame=180$/m)
      await request(screen, 'GET', '', undefined, 401)
      assert.deepEqual(Buffer.from(await (await request(screen, 'GET', key)).arrayBuffer()), data)
      await request('videos', 'POST', key, retired, 410)
      for (const asset of ['', '/index.m3u8', '/part00000.ts'])
        await request(revoked + asset, 'GET', '', undefined, 404)
    } finally {
      await restored.stop()
    }
  },
)
