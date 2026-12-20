const { app, dialog } = require('electron')
const { createUpdateController } = require('./update-controller.cjs')
const { updateFeed } = require('../package.json')

const setupUpdates = (handle, window, preferences) => {
  let isWorkPending = true
  let controller
  const isBusy = () => isWorkPending || preferences.isBusy()
  const changed = (state) => {
    if (!window.isDestroyed()) window.webContents.send('updateStatus', state)
  }
  const approve = (version) =>
    dialog.showMessageBoxSync(window, {
      type: 'question',
      message: 'Restart Asyncvideo to install version ' + version + '?',
      buttons: ['Later', 'Restart and install'],
      cancelId: 0,
      defaultId: 0,
    }) === 1
  const automatic = () => {
    if (preferences.isAutomatic()) controller?.automatic()
  }
  const isAppImage = process.platform !== 'linux' || Boolean(process.env.APPIMAGE)
  if (app.isPackaged && updateFeed && isAppImage) {
    const { autoUpdater } = require('electron-updater')
    const { ReleaseProvider } = require('./release-provider.cjs')
    autoUpdater.setFeedURL({ provider: 'custom', updateProvider: ReleaseProvider, feed: updateFeed })
    controller = createUpdateController(autoUpdater, isBusy, approve, changed)
    setInterval(automatic, 60000).unref()
  }
  handle('updateBusy', (value) => {
    if (typeof value !== 'boolean') throw Error('Invalid activity state')
    isWorkPending = value
    if (controller) changed(controller.read())
    automatic()
  })
  handle('update', (command) => {
    if (command === 'status') return controller?.read() ?? null
    if (!controller) throw Error('Updates are disabled')
    return controller.run(command)
  })
}
module.exports = { setupUpdates }
