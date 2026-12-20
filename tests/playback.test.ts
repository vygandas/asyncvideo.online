import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyPlayback } from '../packages/api-client/src/playback-check.util.ts'

const body = '#EXTINF:4.000000,\npart00000.ts\n'
const playlist = '#EXTM3U\n' + body + '#EXT-X-ENDLIST\n'
const segment = new Uint8Array(188 * 3)
for (let offset = 0; offset < segment.length; offset += 188) segment[offset] = 0x47

test('one-segment clips are verified with one media request', async () => {
  const requestList: string[] = []
  await verifyPlayback(4, async (asset) => {
    requestList.push(asset)
    return asset === 'index.m3u8' ? Buffer.from(playlist) : segment
  })
  assert.deepEqual(requestList, ['index.m3u8', 'part00000.ts'])
})

test('incomplete or unexpected playlists cannot direct requests to arbitrary paths', async () => {
  for (const data of [
    '',
    '<html>Unavailable</html>',
    '#EXTM3U\n' + body,
    playlist.replace(body, ''),
    playlist.replace('4.000000', '0'),
    playlist.replace('4.000000', '2'),
    playlist.replace('part00000.ts', '../part00000.ts'),
    playlist.replace('part00000.ts', 'https://invalid.example/part00000.ts'),
    playlist.replace('part00000.ts', 'part00001.ts'),
    playlist.replace(body, body + body),
  ]) {
    const requestList: string[] = []
    await assert.rejects(
      verifyPlayback(4, async (asset) => {
        requestList.push(asset)
        return Buffer.from(data)
      }),
    )
    assert.deepEqual(requestList, ['index.m3u8'])
  }
})

test('empty, truncated or misaligned transport streams fail verification', async () => {
  const broken = segment.slice()
  broken[188] = 0
  for (const sample of [new Uint8Array(), segment.slice(1), segment.slice(0, 188), broken]) {
    await assert.rejects(
      verifyPlayback(4, async (asset) => (asset === 'index.m3u8' ? Buffer.from(playlist) : sample)),
    )
  }
})
