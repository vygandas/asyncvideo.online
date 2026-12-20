const { app, globalShortcut } = require('electron')
const { readFileSync, writeFileSync, renameSync } = require('node:fs')
const { join } = require('node:path')
const { createLauncher, defaultShortcut, isValidShortcut, recordingKeys } = require('./shortcut.cjs')
const { createTray } = require('./tray.cjs')

const load = (file) => {
  try {
    const value = JSON.parse(readFileSync(file, 'utf8'))
    if (isValidShortcut(value.shortcut) && typeof value.isTrayEnabled === 'boolean') return value
    throw Error('Invalid recorder preferences')
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Could not restore preferences', error.name)
    return { shortcut: defaultShortcut, isTrayEnabled: true }
  }
}

const setupPreferences = (handle, show, send, capture) => {
  const file = join(app.getPath('userData'), 'preferences.json')
  const launcher = createLauncher(globalShortcut, show)
  const saved = load(file)
  let { shortcut, isTrayEnabled } = saved
  let isAutomatic = saved.isAutomatic === true
  let warning = ''
  let state = 'idle'
  let tray
  const sendControl = (command) => {
    if (command === 'stop' && state === 'paused') show()
    send(command)
  }
  const refresh = () => {
    if (isTrayEnabled && !tray) {
      try {
        tray = createTray(show, sendControl)
      } catch (error) {
        console.error('Tray unavailable', error.name)
      }
    }
    if (!isTrayEnabled && tray) {
      tray.destroy()
      tray = undefined
    }
    tray?.refresh(state, launcher.isActive() ? shortcut : '', capture.isConcealed(), warning)
  }
  const read = () => ({
    shortcut,
    isShortcutActive: launcher.isActive(),
    isTrayEnabled,
    isAutomatic,
    version: app.getVersion(),
    isTrayAvailable: !isTrayEnabled || Boolean(tray),
    defaultShortcut,
  })
  try {
    launcher.replace(shortcut, () => {})
  } catch (error) {
    console.info('Launcher unavailable', error.name)
  }
  refresh()
  handle('preferences', read)
  handle('captureWarning', (text) => {
    if (typeof text !== 'string') throw Error('Invalid capture warning')
    warning = text.slice(0, 100)
    refresh()
  })
  handle('configure', (next, isEnabled, isChecking = isAutomatic) => {
    if (typeof isEnabled !== 'boolean' || typeof isChecking !== 'boolean' || state !== 'idle')
      throw Error('Cannot change preferences')
    launcher.replace(next, () => {
      writeFileSync(
        file + '.tmp',
        JSON.stringify({ shortcut: next, isTrayEnabled: isEnabled, isAutomatic: isChecking }),
        {
          mode: 0o600,
        },
      )
      renameSync(file + '.tmp', file)
    })
    shortcut = next
    isTrayEnabled = isEnabled
    isAutomatic = isChecking
    refresh()
    return read()
  })
  let unavailableList = []
  const activeKeyList = []
  handle('recording', async (next) => {
    if (!['idle', 'recording', 'paused'].includes(next)) throw Error('Invalid recording state')
    if (state === 'idle' && next !== 'idle') {
      for (const [command, key] of Object.entries(recordingKeys)) {
        if (globalShortcut.register(key, () => sendControl(command))) {
          activeKeyList.push(key)
          continue
        }
        unavailableList.push(command)
      }
    }
    if (next === 'idle') {
      warning = ''
      for (const key of activeKeyList.splice(0)) globalShortcut.unregister(key)
      unavailableList = []
    }
    state = next
    refresh()
    await capture.update(state)
    return unavailableList
  })
  app.on('will-quit', () => {
    globalShortcut.unregisterAll()
    tray?.destroy()
  })
  return { isBusy: () => state !== 'idle', canHide: () => Boolean(tray), isAutomatic: () => isAutomatic }
}
module.exports = { setupPreferences }
