import assert from 'node:assert/strict'
import test from 'node:test'
import { recordingClock } from '../packages/ui/src/recording-clock.util.ts'
import { durationWarning } from '../packages/ui/src/duration-warning.util.ts'

test('only active time counts across a long pause and duplicate commands', () => {
  let now = 1500
  const clock = recordingClock(() => now)
  now += 19260
  clock.pause()
  now += 46500
  clock.pause()
  assert.equal(clock.seconds(), 19.26)
  clock.resume()
  now += 35000
  clock.resume()
  now += 11000
  clock.pause()
  now += 1000
  assert.equal(clock.seconds(), 65.26)
})

test('short playback triggers recovery and ordinary uploads and rounding do not', () => {
  assert.match(durationWarning(65.26, 19.29) ?? '', /00:19 of 01:05/)
  assert.equal(durationWarning(65.26, 65.22), undefined)
  assert.equal(durationWarning(65, 63), undefined)
  assert.equal(durationWarning(undefined, 19.29), undefined)
})
