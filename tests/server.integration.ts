import { checkSourceStorage } from './source-storage.ts'
import { CHUNK_SIZE } from '@asyncvideo/contracts/upload.constants'
import { db } from '@asyncvideo/core'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { oauthFixture } from './oauth.ts'

test(
  'interrupted upload, independent workers, playback and access controls',
  { timeout: 90000 },
  async (t) => {
    const folder = await mkdtemp(join(tmpdir(), 'av-test-'))
    const schema = 'test_' + crypto.randomUUID().replaceAll('-', '')
    const origin = 'http://127.0.0.1:17382'
    const email = 'admin@example.test',
      password = crypto.randomUUID()
    const url = new URL(process.env.DATABASE_URL!)
    url.searchParams.set('options', '-c search_path=' + schema)
    await db.query('CREATE SCHEMA ' + schema)
    const oauth = await oauthFixture('team@example.test')
    t.after(() => oauth.close())
    const env = {
      ...process.env,
      ...oauth.env,
      DATABASE_URL: url.href,
      ADMIN_EMAIL: email,
      ADMIN_PASSWORD: password,
      DATA_DIR: folder,
      S3_BUCKET: process.env.RUN_S3 ? 'asyncvideo-test' : '',
      PUBLIC_URL: origin,
      HOST: '127.0.0.1',
      PORT: '17382',
      USER_QUOTA_MB: '512',
      MAX_UPLOAD_MB: '256',
    }
    const childList = ['api', 'worker', 'worker'].map((name) =>
      spawn(process.execPath, ['--import', 'tsx', 'apps/' + name + '/src/main.ts'], {
        env,
        stdio: ['ignore', 'ignore', 'inherit'],
      }),
    )
    t.after(async () => {
      await Promise.all(
        childList.map(async (child) => {
          if (child.exitCode === null && child.signalCode === null) {
            child.kill('SIGTERM')
            await once(child, 'exit')
          }
        }),
      )
      await db.query('DROP SCHEMA ' + schema + ' CASCADE')
      await db.end()
      await rm(folder, { recursive: true, force: true })
    })
    for (let i = 0; i < 60; i++) {
      if ((await fetch(origin + '/health').catch(() => null))?.ok) break
      await delay(200)
    }
    const request = async (
      path: string,
      method = 'GET',
      auth = '',
      data?: unknown,
      status = method === 'POST' ? 201 : 200,
    ) => {
      const isBinary = Buffer.isBuffer(data)
      const response = await fetch(origin + '/api/' + path, {
        method,
        headers: {
          ...(auth.startsWith('av_')
            ? { Authorization: 'Bearer ' + auth }
            : auth
              ? { Cookie: auth }
              : {}),
          ...(data
            ? { 'Content-Type': isBinary ? 'application/octet-stream' : 'application/json' }
            : {}),
        },
        body: isBinary ? new Uint8Array(data) : JSON.stringify(data),
      })
      if (response.status !== status)
        assert.fail(
          method +
            ' ' +
            path +
            ' returned ' +
            response.status +
            ' expected ' +
            status +
            ' ' +
            (await response.text()).slice(0, 200),
        )
      return response
    }
    const spec = await (await request('openapi.json')).json()
    assert.equal(
      spec.paths['/api/videos'].post.requestBody.content['application/json'].schema.title,
      'Upload',
    )
    const uploadSchema = spec.paths['/api/videos'].post.requestBody.content['application/json'].schema
    assert.deepEqual(uploadSchema.required, ['id', 'title', 'size'])
    assert.equal(uploadSchema.properties.size.type, 'integer')
    assert.ok(uploadSchema.properties.owner.description)
    assert.equal(uploadSchema.properties.title.examples[0], 'Product walkthrough')
    const resultSchema = spec.paths['/api/videos'].post.responses[201].content['application/json'].schema
    assert.equal(resultSchema.properties.views.type, 'integer')
    assert.ok(resultSchema.properties.status.examples.length)
    const admin = (await request('login', 'POST', '', { email, password })).headers
      .get('set-cookie')!
      .split(';')[0]
    const person = await (
      await request('users', 'POST', admin, { email: 'team@example.test', password })
    ).json()
    const { key, id: keyId } = await (
      await request('keys', 'POST', admin, { name: 'Laptop', owner: person.id })
    ).json()
    await request('keys', 'GET', key, undefined, 403)
    await request('users', 'GET', key, undefined, 403)
    const file = join(folder, 'test.mp4')
    execFileSync('ffmpeg', [
      '-loglevel',
      'error',
      '-f',
      'lavfi',
      '-i',
      'testsrc2=s=640x360:r=30',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440',
      '-t',
      '10',
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-crf',
      '0',
      '-c:a',
      'aac',
      file,
    ])
    const source = await readFile(file)
    assert.ok(source.length > CHUNK_SIZE)
    await checkSourceStorage(request, key, admin, source, schema)
    const payload = { id: crypto.randomUUID(), title: 'QA video', size: source.length }
    const path = 'videos/' + payload.id
    await request('videos', 'POST', key, payload)
    await request(path, 'GET', admin, undefined, 404)
    const first = source.subarray(0, CHUNK_SIZE)
    await request(path + '/parts/0', 'PUT', key, first)
    await request(path + '/parts/0', 'PUT', key, first, 409)
    const resume = await (await request('videos', 'POST', key, payload)).json()
    assert.equal(resume.received, CHUNK_SIZE)
    for (let offset = resume.received; offset < source.length; offset += CHUNK_SIZE) {
      await request(path + '/parts/' + offset, 'PUT', key, source.subarray(offset, offset + CHUNK_SIZE))
    }
    let video
    for (let i = 0; i < 100; i++) {
      video = await (await request(path, 'GET', key)).json()
      if (['ready', 'failed'].includes(video.status)) break
      await delay(300)
    }
    assert.equal(video.status, 'ready')
    assert.deepEqual(video.originalList, [])
    await request(path + '/originals/screen', 'GET', key, undefined, 404)
    assert.ok(Math.abs(video.duration - 10) < 0.2)
    await request(path + '/captions', 'PUT', key, {
      text: 'WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nHello',
    })
    const watch = 'watch/' + video.token
    const playlist = await (await request(watch + '/index.m3u8')).text()
    assert.ok(playlist.includes('#EXT-X-ENDLIST'))
    assert.ok(playlist.includes('part00002.ts'))
    const assetList = ['', '/index.m3u8', '/part00000.ts', '/poster.jpg', '/captions.vtt']
    for (const file of assetList)
      assert.ok((await (await request(watch + file)).arrayBuffer()).byteLength)
    const session = crypto.randomUUID()
    for (const seconds of [0, 5, 3]) await request(watch + '/play', 'POST', '', { session, seconds })
    const stats = await (await request(path, 'GET', key)).json()
    assert.equal(stats.views, 1)
    assert.equal(stats.seconds, 5)
    await oauth.check(origin)
    if (process.env.RUN_NATIVE)
      await (await import('./native-linux.ts')).nativeCapture(origin, key, folder)
    if (process.env.RUN_DESKTOP) await (await import('./desktop.ts')).desktopCheck(origin, key, folder)
    if (process.env.RUN_BROWSER)
      await (await import('./browser.ts')).checkBrowser(origin, email, password, video.token)
    const locked = await (await request(path, 'PATCH', key, { access: 'password', password })).json()
    for (const file of assetList) {
      await request(watch + file, 'GET', '', undefined, 404)
      await request('watch/' + locked.token + file, 'GET', '', undefined, 401)
    }
    const pass = (await request('watch/' + locked.token + '/unlock', 'POST', '', { password })).headers
      .get('set-cookie')!
      .split(';')[0]
    await request('watch/' + locked.token + '/part00000.ts', 'GET', pass)
    const closed = await (await request(path, 'PATCH', key, { access: 'private' })).json()
    await request('watch/' + locked.token + '/part00000.ts', 'GET', pass, undefined, 404)
    await request('watch/' + closed.token, 'GET', '', undefined, 404)
    await request('watch/' + closed.token, 'GET', key)
    await request(path, 'DELETE', key)
    await request('watch/' + closed.token, 'GET', key, undefined, 404)
    await request('keys/' + keyId, 'DELETE', admin)
    await request('me', 'GET', key, undefined, 401)
  },
)
