import assert from 'node:assert/strict'
import test from 'node:test'
import {
  cameraBounds,
  constrainLayout,
  maxSize,
  minSize,
} from '../packages/ui/src/camera-layout.util.ts'

test('camera stays inside landscape, portrait and square captures at either size limit', () => {
  const sizesList = [
    [1920, 1080],
    [720, 1280],
    [800, 800],
  ]
  const low = constrainLayout({ x: -1, y: -1, size: 0 })
  const high = constrainLayout({ x: 2, y: 2, size: 100 })
  assert.deepEqual(low, { x: 0, y: 0, size: minSize })
  assert.deepEqual(high, { x: 1, y: 1, size: maxSize })
  for (const [width, height] of sizesList) {
    const start = cameraBounds(width, height, low)
    const end = cameraBounds(width, height, high)
    assert.ok(start.left > 0 && start.top > 0)
    assert.ok(Math.abs(width - end.left - end.diameter - start.left) < 0.001)
    assert.ok(Math.abs(height - end.top - end.diameter - start.top) < 0.001)
    assert.ok(end.diameter > start.diameter)
  }
})
