const { app, BrowserWindow, clipboard, desktopCapturer, dialog, ipcMain, session } = require('electron')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')
const { createCaptureWindow } = require('./capture-window.cjs')
const { setupPreferences } = require('./preferences.cjs')
const { setupUpdates } = require('./updates.cjs')
const connect = require('./connection.cjs')
const index = join(__dirname, '../renderer/index.html')
let window, selected, capture
let sourceList = []
let isQuitting = false

const handle = (name, callback) => {
  ipcMain.handle(name, (event, ...argumentList) => {
    if (!trusted(event.senderFrame)) throw Error('Unknown sender')
    return callback(...argumentList)
  })
}
const trusted = (frame) => {
  return frame && frame === window?.webContents.mainFrame && frame.url === pathToFileURL(index).href
}

handle('copy', (text) => clipboard.writeText(text))
handle('sources', async () => {
  const choiceList = await desktopCapturer.getSources({
    types: ['screen', 'window'],
    thumbnailSize: { width: 260, height: 160 },
  })
  sourceList = choiceList.filter((source) => !capture.isRecorder(source))
  return sourceList.map(({ id, name, thumbnail }) => ({ id, name, preview: thumbnail.toDataURL() }))
})
ipcMain.on('choose', (event, id) => {
  if (trusted(event.senderFrame)) selected = sourceList.find((source) => source.id === id)
})
handle('transcribe', require('./speech.cjs'))

const send = (command) => window?.webContents.send('shortcut', command)
const show = () => capture?.request()
const start = async () => {
  if (!app.requestSingleInstanceLock()) return app.quit()
  app.on('second-instance', show)
  app.on('activate', show)
  app.on('before-quit', () => {
    isQuitting = true
  })
  await app.whenReady()
  await connect(handle)
  window = new BrowserWindow({
    width: 490,
    icon: join(__dirname, '../build/icon.png'),
    height: 740,
    minWidth: 380,
    minHeight: 580,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  })
  capture = createCaptureWindow(window, send)
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  const ses = session.defaultSession
  ses.setPermissionRequestHandler((contents, permission, done) =>
    done(contents === window.webContents && ['media', 'display-capture'].includes(permission)),
  )
  ses.setPermissionCheckHandler(
    (contents, permission) =>
      contents === window.webContents && ['media', 'display-capture'].includes(permission),
  )
  ses.setDisplayMediaRequestHandler((req, done) => {
    const source = selected
    sourceList = []
    selected = null
    if (!trusted(req.frame) || !source || capture.isRecorder(source)) return done(null)
    void capture.begin(source.id).then(
      () => done({ video: source, ...(req.audioRequested && { audio: 'loopback' }) }),
      () => done(null),
    )
  })
  const preferences = setupPreferences(handle, show, send, capture)
  setupUpdates(handle, window, preferences)
  window.on('hide', () => {
    if (!capture.isConcealed()) send('hide')
  })
  window.on('close', (event) => {
    if (!isQuitting && preferences.canHide()) {
      event.preventDefault()
      window.hide()
      return
    }
    if (!preferences.isBusy()) return
    if (capture.isConcealed() && !window.isVisible()) {
      event.preventDefault()
      isQuitting = false
      show()
      return
    }
    show()
    if (
      dialog.showMessageBoxSync(window, {
        type: 'warning',
        message:
          'Quit during recording? Recent footage may be lost. Saved parts will remain on this device.',
        buttons: ['Keep recording', 'Quit'],
        cancelId: 0,
        defaultId: 0,
      }) === 0
    ) {
      event.preventDefault()
      isQuitting = false
    }
  })
  await window.loadFile(index)
}
app.on('window-all-closed', () => app.quit())
void start().catch((error) => {
  console.error('Could not start recorder', error)
  app.exit(1)
})
