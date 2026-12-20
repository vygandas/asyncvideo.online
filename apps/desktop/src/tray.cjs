const { Tray, Menu, nativeImage, app } = require('electron')
const { join } = require('node:path')
const createTray = (show, send) => {
  const icon = nativeImage
    .createFromPath(join(__dirname, '../build/icon.png'))
    .resize({ width: 20, height: 20 })
  if (icon.isEmpty()) throw Error('Missing tray icon')
  const tray = new Tray(icon)
  tray.on('click', show)
  const refresh = (state, shortcut) => {
    const isIdle = state === 'idle'
    const isPaused = state === 'paused'
    const status = isIdle ? 'Ready' : isPaused ? 'Paused' : 'Recording'
    tray.setToolTip('Asyncvideo · ' + status)
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Asyncvideo · ' + status, enabled: false },
        { type: 'separator' },
        {
          label: shortcut
            ? 'Show recorder   ' +
              shortcut.replace('CommandOrControl', process.platform === 'darwin' ? '⌘' : 'Ctrl')
            : 'Show recorder',
          click: show,
        },
        { label: isPaused ? 'Resume' : 'Pause', visible: !isIdle, click: () => send('pause') },
        { label: 'Stop & share', visible: !isIdle, click: () => send('stop') },
        { type: 'separator' },
        { label: 'Quit Asyncvideo', click: () => app.quit() },
      ]),
    )
  }
  return { refresh, destroy: () => tray.destroy() }
}
module.exports = { createTray }
