const {
  app,
  BrowserWindow,
  clipboard,
  desktopCapturer,
  dialog,
  globalShortcut,
  ipcMain,
  safeStorage,
  session,
  shell,
} = require('electron')
const { appendFile, mkdtemp, readFile, rm, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')
const run = require('node:util').promisify(require('node:child_process').execFile)

const index = join(__dirname, '../renderer/index.html')
const file = join(app.getPath('userData'), 'connection.json')
let window,
  connection,
  sources = [],
  selected,
  busy = false
const canSave = () =>
  safeStorage.isEncryptionAvailable() &&
  (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text')
const state = () => ({
  server: connection?.server || '',
  persistent: canSave(),
  whisper: Boolean(process.env.WHISPER_MODEL),
})
const handle = (name, callback) => {
  ipcMain.handle(name, (event, ...args) => {
    if (!trusted(event.senderFrame)) throw Error('Unknown sender')
    return callback(...args)
  })
}
const trusted = (frame) => {
  return frame && frame === window?.webContents.mainFrame && frame.url === pathToFileURL(index).href
}

const request = async (path, method = 'GET', body, config = connection) => {
  if (!config) throw Error('Connect a server first')
  if (!/^\/(me|events|videos(?:\/[a-f0-9-]{36}(?:\/(?:parts\/\d+|captions|retry))?)?)$/.test(path))
    throw Error('Invalid endpoint')
  const binary = body instanceof Uint8Array
  const response = await fetch(config.server + '/api' + path, {
    method,
    redirect: 'error',
    signal: AbortSignal.timeout(90000),
    headers: {
      Authorization: 'Bearer ' + config.key,
      ...(body ? { 'Content-Type': binary ? 'application/octet-stream' : 'application/json' } : {}),
    },
    body: binary ? body : JSON.stringify(body),
  })
  return { status: response.status, data: await response.json() }
}
handle('state', state)
handle('connect', async (server, key) => {
  const url = new URL(server)
  if (
    url.origin !== server ||
    !(
      url.protocol === 'https:' ||
      (url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))
    )
  )
    throw Error('Use an HTTPS server URL or localhost')
  const config = { server, key }
  const result = await request('/me', 'GET', undefined, config)
  if (result.status !== 200) throw Error('Check the API key for this server')
  if (canSave())
    await writeFile(
      file,
      JSON.stringify({ server, secret: safeStorage.encryptString(key).toString('base64') }),
      { mode: 0o600 },
    )
  if (!canSave()) await rm(file, { force: true })
  connection = config
  return state()
})
handle('disconnect', async () => {
  connection = null
  await rm(file, { force: true })
})
handle('request', (path, method, body) => request(path, method, body))
handle('copy', (text) => clipboard.writeText(text))
handle('open', (path) => {
  if (!/^\/(watch\/[a-f0-9-]{36})?$/.test(path)) throw Error('Unknown page')
  return shell.openExternal(connection.server + path)
})
handle('sources', async () => {
  sources = await desktopCapturer.getSources({
    types: ['screen', 'window'],
    thumbnailSize: { width: 260, height: 160 },
  })
  return sources.map(({ id, name, thumbnail }) => ({ id, name, preview: thumbnail.toDataURL() }))
})
ipcMain.on('choose', (event, id) => {
  if (trusted(event.senderFrame)) selected = sources.find((source) => source.id === id)
})
handle('recording', (active) => {
  busy = Boolean(active)
  globalShortcut.unregisterAll()
  if (busy) {
    for (const [key, command] of [
      ['P', 'pause'],
      ['S', 'stop'],
    ]) {
      globalShortcut.register('CommandOrControl+Shift+' + key, () =>
        window.webContents.send('shortcut', command),
      )
    }
  }
})

let speechDir
handle('transcribe', async (bytes) => {
  if (!process.env.WHISPER_MODEL) throw Error('Set WHISPER_MODEL to a local whisper.cpp model')
  if (bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length > 4194304) throw Error('Invalid recording data')
    speechDir ??= await mkdtemp(join(tmpdir(), 'asyncvideo-speech-'))
    await appendFile(join(speechDir, 'input'), bytes)
    return
  }
  const cwd = speechDir
  speechDir = undefined
  if (!cwd) throw Error('No audio')
  try {
    await run(
      'ffmpeg',
      [
        '-nostdin',
        '-loglevel',
        'error',
        '-protocol_whitelist',
        'file',
        '-format_whitelist',
        'matroska,webm,mov,mp4,m4a,3gp,3g2,mj2',
        '-i',
        'input',
        '-ar',
        '16000',
        '-ac',
        '1',
        '-vn',
        'speech.wav',
      ],
      { cwd, timeout: 600000 },
    )
    await run(
      'whisper-cli',
      ['-m', process.env.WHISPER_MODEL, '-l', 'auto', '-f', 'speech.wav', '-ovtt', '-of', 'captions'],
      { cwd, timeout: 7200000 },
    )
    return await readFile(join(cwd, 'captions.vtt'), 'utf8')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

app.whenReady().then(async () => {
  try {
    const { server, secret } = JSON.parse(await readFile(file, 'utf8'))
    if (canSave()) connection = { server, key: safeStorage.decryptString(Buffer.from(secret, 'base64')) }
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Could not restore the saved connection', error.message)
  }
  window = new BrowserWindow({
    width: 490,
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
    done(trusted(req.frame) && selected ? { video: selected } : null)
    sources = []
    selected = null
  })
  window.on('close', (event) => {
    if (
      busy &&
      dialog.showMessageBoxSync(window, {
        type: 'warning',
        message: 'A recording is in progress. Quit and discard it?',
        buttons: ['Keep recording', 'Discard'],
        cancelId: 0,
      }) === 0
    )
      event.preventDefault()
  })
  await window.loadFile(index)
})
app.on('window-all-closed', () => app.quit())
