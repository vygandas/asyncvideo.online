import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import test from 'node:test'
const { createLauncher, isValidShortcut } = createRequire(import.meta.url)(
  '../apps/desktop/src/shortcut.cjs',
)
test('launcher requires a modifier and reserves pause and stop', () => {
  for (const value of ['', 'CommandOrControl+Space', 'Alt+Shift+F8'])
    assert.equal(isValidShortcut(value), true)
  for (const value of [
    null,
    'Space',
    'CommandOrControl+Shift+P',
    'CommandOrControl+Shift+S',
    'Alt+Tab',
    'Alt+Alt+V',
  ])
    assert.equal(isValidShortcut(value), false)
})
test('unavailable bindings and disk errors preserve the working shortcut', () => {
  const keys = new Set<string>()
  const launcher = createLauncher(
    {
      register: (key: string) => {
        if (keys.has(key)) return false
        keys.add(key)
        return true
      },
      isRegistered: (key: string) => keys.has(key),
      unregister: (key: string) => keys.delete(key),
    },
    () => {},
  )
  launcher.replace('Alt+V', () => {})
  keys.add('Alt+J')
  assert.throws(() => launcher.replace('Alt+J', () => assert.fail()), /unavailable/)
  assert.throws(
    () =>
      launcher.replace('Alt+W', () => {
        throw Error('Disk full')
      }),
    /Disk full/,
  )
  assert.deepEqual([...keys], ['Alt+V', 'Alt+J'])
  launcher.replace('', () => {})
  assert.deepEqual([...keys], ['Alt+J'])
})
