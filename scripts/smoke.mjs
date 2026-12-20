import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'

const { PUBLIC_URL, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env
assert.ok(['http://127.0.0.1:3080', 'http://localhost:3080'].includes(PUBLIC_URL))
const base = PUBLIC_URL + '/api'
const login = await fetch(base + '/login', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
})
assert.equal(login.status, 201)
const cookie = login.headers.get('set-cookie').split(';')[0]
const id = crypto.randomUUID()
const path = base + '/videos/' + id
try {
  const sample = execFileSync('ffmpeg', [
    '-hide_banner',
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc2=s=640x360:r=30',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=660',
    '-t',
    '5',
    '-c:v',
    'libvpx',
    '-deadline',
    'realtime',
    '-c:a',
    'libopus',
    '-f',
    'webm',
    'pipe:1',
  ])
  const start = await fetch(base + '/videos', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ id, title: 'Local smoke test', size: sample.length }),
  })
  assert.equal(start.status, 201)
  const part = await fetch(path + '/parts/0', {
    method: 'PUT',
    headers: { cookie, 'content-type': 'application/octet-stream' },
    body: sample,
  })
  assert.equal(part.status, 200)
  let video
  for (let i = 0; i < 60; i++) {
    video = await (await fetch(path, { headers: { cookie } })).json()
    if (video.status === 'ready' || video.status === 'failed') break
    await delay(500)
  }
  assert.equal(video.status, 'ready')
  const playlist = await fetch(base + '/watch/' + video.token + '/index.m3u8')
  assert.equal(playlist.status, 200)
  assert.match(await playlist.text(), /part00001.ts/)
  console.log('The local API, database, worker, storage volume and signed-out HLS endpoint passed.')
} finally {
  await fetch(path, { method: 'DELETE', headers: { cookie } })
  await fetch(base + '/logout', { method: 'POST', headers: { cookie } })
}
