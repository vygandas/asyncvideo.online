const { Tray, Menu, nativeImage, app } = require('electron')
const { join } = require('node:path')
const { trayMenu, trayClick } = require('./tray-menu.cjs')
const createTray = (show, send) => {
  const icon = nativeImage
    .createFromPath(join(__dirname, '../build/icon.png'))
    .resize({ width: 20, height: 20 })
  if (icon.isEmpty()) throw Error('Missing tray icon')
  const tray = new Tray(icon)
  let isRecordingScreen = false
  const openMenu = () => {
    if (process.platform === 'win32') tray.popUpContextMenu()
  }
  tray.on('click', () => trayClick(isRecordingScreen, show, openMenu))
  const actions = { show, send, quit: () => app.quit() }
  const refresh = (state, shortcut, isConcealed, warning) => {
    isRecordingScreen = state === 'recording' && isConcealed
    const { title, itemList } = trayMenu(state, shortcut, actions, isRecordingScreen)
    tray.setToolTip(warning ? title + ' · ' + warning : title)
    tray.setContextMenu(Menu.buildFromTemplate(itemList))
  }
  return { refresh, destroy: () => tray.destroy() }
}
module.exports = { createTray }
