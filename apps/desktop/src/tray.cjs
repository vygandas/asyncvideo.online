const { Tray, Menu, nativeImage, app } = require('electron')
const { join } = require('node:path')
const { trayMenu } = require('./tray-menu.cjs')
const createTray = (show, send) => {
  const icon = nativeImage
    .createFromPath(join(__dirname, '../build/icon.png'))
    .resize({ width: 20, height: 20 })
  if (icon.isEmpty()) throw Error('Missing tray icon')
  const tray = new Tray(icon)
  tray.on('click', show)
  const actions = { show, send, quit: () => app.quit() }
  const refresh = (state, shortcut) => {
    const { title, itemList } = trayMenu(state, shortcut, actions)
    tray.setToolTip(title)
    tray.setContextMenu(Menu.buildFromTemplate(itemList))
  }
  return { refresh, destroy: () => tray.destroy() }
}
module.exports = { createTray }
