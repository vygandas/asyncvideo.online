import assert from 'node:assert/strict'
import test from 'node:test'
import { recoverWebm } from '../packages/ui/src/recover-webm.util.ts'

const webm = (dataList: BlobPart[]) => new Blob(dataList, { type: 'video/webm' })
const header = Uint8Array.of(
  0x1a,
  0x45,
  0xdf,
  0xa3,
  0x80,
  0x18,
  0x53,
  0x80,
  0x67,
  0xff,
  0x1f,
  0x43,
  0xb6,
  0x75,
  0xff,
)
const block = Uint8Array.of(0xa3, 0x85, 0x81, 0, 0, 0x80, 0xa3)

test('a valid final payload may itself end in a block marker', async () => {
  const file = webm([header, block])
  assert.equal(await recoverWebm(file), file)
})

test('only an incomplete WebM element is removed from an interrupted recording', async () => {
  const group = Uint8Array.of(0xa0, 0x84, 0xa1, 0x82, 0, 0)
  const complete = webm([header, block, group])
  for (const tail of [Uint8Array.of(0xa3), Uint8Array.of(0xa0, 0x85, 1, 2), Uint8Array.of(0xa3, 0x40)]) {
    const restored = await recoverWebm(webm([complete, tail]))
    assert.equal(restored.type, complete.type)
    assert.deepEqual(await restored.arrayBuffer(), await complete.arrayBuffer())
  }
})

test('large payloads can straddle read boundaries', async () => {
  const size = 1024 * 1024
  const large = webm([header, Uint8Array.of(0xa3, 0x30, 0, 0), new Uint8Array(size), block])
  assert.equal((await recoverWebm(webm([large, Uint8Array.of(0xa0)]))).size, large.size)
})

test('other formats and unrecognized bytes pass through unchanged', async () => {
  const mp4 = new Blob([header, block, block.slice(0, 1)], { type: 'video/mp4' })
  const unknown = webm([block, block.slice(0, 1)])
  assert.equal(await recoverWebm(mp4), mp4)
  assert.equal(await recoverWebm(unknown), unknown)
})
