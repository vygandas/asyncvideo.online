import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { createRequire } from 'node:module'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'

const { createUpdateController } = createRequire(import.meta.url)(
  '../apps/desktop/src/update-controller.cjs',
)
test('updates require idle state, explicit download and a separate restart approval', async () => {
  const callList: string[] = []
  let isBusy = true
  let isApproved = false
  let isStartingWork = false
  const updater = Object.assign(new EventEmitter(), {
    autoDownload: true,
    autoInstallOnAppQuit: true,
    allowDowngrade: true,
    checkForUpdates: async () => {
      callList.push('checked')
      return { isUpdateAvailable: true, updateInfo: { version: '1.1.0' } }
    },
    downloadUpdate: async () => {
      isBusy = true
      callList.push('downloaded')
    },
    quitAndInstall: () => callList.push('installed'),
  })
  const updates = createUpdateController(
    updater,
    () => isBusy,
    () => {
      isBusy = isStartingWork
      return isApproved
    },
    () => {},
  )
  assert.equal(updater.autoDownload, false)
  assert.equal(updater.autoInstallOnAppQuit, false)
  assert.equal(updater.allowDowngrade, false)
  updates.automatic()
  await assert.rejects(updates.run('check'), /Finish/)
  assert.deepEqual(callList, [])
  isBusy = false
  await assert.rejects(updates.run('install'), /Invalid/)
  updates.automatic()
  await setImmediate()
  assert.equal(updates.read().phase, 'available')
  assert.deepEqual(callList, ['checked'])
  await updates.run('download')
  await assert.rejects(updates.run('install'), /Finish/)
  isBusy = false
  await updates.run('install')
  isApproved = true
  isStartingWork = true
  await updates.run('install')
  assert.deepEqual(callList, ['checked', 'downloaded'])
  isBusy = false
  isStartingWork = false
  await updates.run('install')
  assert.deepEqual(callList, ['checked', 'downloaded', 'installed'])
  await assert.rejects(updates.run('install'), /Invalid/)
})
