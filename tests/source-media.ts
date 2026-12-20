import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import type { SourceKind } from '@asyncvideo/contracts/original.model'

const amplitude = (data: Buffer, frequency: number) => {
  const length = Math.min(1200, data.length / 2 - 1600)
  assert.ok(length > 800)
  let x = 0,
    y = 0
  for (let index = 0; index < length; index++) {
    const sample = data.readInt16LE(3200 + index * 2)
    const phase = (2 * Math.PI * index * frequency) / 8000
    x += Math.sin(phase) * sample
    y += Math.cos(phase) * sample
  }
  return Math.hypot(x, y) / length
}
export const verifyTones = (input: Buffer, isMicrophone: boolean, isDesktop: boolean) => {
  const decoded = spawnSync(
    'ffmpeg',
    ['-v', 'error', '-xerror', '-i', 'pipe:0', '-ac', '1', '-ar', '8000', '-f', 's16le', 'pipe:1'],
    { input },
  )
  assert.ifError(decoded.error)
  assert.equal(decoded.status, 0, decoded.stderr.toString())
  const audio = decoded.stdout
  const mic = amplitude(audio, 440)
  const desktop = amplitude(audio, 880)
  assert.ok(isMicrophone ? mic > 200 : mic < 50, 'Microphone level ' + mic)
  assert.ok(isDesktop ? desktop > 200 : desktop < 50, 'Desktop level ' + desktop)
}
export const verifyFile = (input: Buffer, kind: SourceKind) => {
  const isVideo = kind === 'screen' || kind === 'camera'
  const probe = spawnSync('ffmpeg', ['-hide_banner', '-i', 'pipe:0', '-f', 'null', '-'], { input })
  assert.equal(probe.status, 0)
  assert.doesNotMatch(probe.stderr.toString(), /Error parsing|Error while decoding|Invalid data/)
  const info = probe.stderr.toString().split('Stream mapping:')[0]
  assert.equal(info.includes('Video:'), isVideo)
  assert.equal(info.includes('Audio:'), !isVideo)
  if (!isVideo) return verifyTones(input, kind === 'microphone', kind === 'desktop')
  const frame = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', 'pipe:0', '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'],
    { input },
  )
  assert.equal(frame.length, 640 * 360 * 3)
  for (const [x, y] of [
    [10, 10],
    [320, 180],
    [62, 296],
    [622, 330],
  ]) {
    const pixel = (640 * y + x) * 3
    assert.ok(
      kind === 'screen' ? frame[pixel + 2] > 180 : frame[pixel] > 180,
      'Unobstructed ' + kind + ' expected',
    )
  }
}
