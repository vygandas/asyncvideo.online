const downloadSource = require('./download.cjs')
const { app, safeStorage, shell } = require('electron')
const { readFile, rm, writeFile } = require('node:fs/promises')
const { join } = require('node:path')
let connection
const file = join(app.getPath('userData'), 'connection.json')
let isPersistent = false
const canSave = async () => {
  if (
    process.platform === 'linux' &&
    ['basic_text', 'unknown'].includes(safeStorage.getSelectedStorageBackend())
  )
    return false
  return safeStorage.isAsyncEncryptionAvailable()
}
const save = async (server, key) => {
  const secret = (await safeStorage.encryptStringAsync(key)).toString('base64')
  await writeFile(file, JSON.stringify({ server, secret }), { mode: 0o600 })
}
const checkServer = (server) => {
  const url = new URL(server)
  if (url.origin !== server) throw Error('Use a server origin without a path')
  if (url.protocol === 'https:') return
  if (url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) return
  throw Error('Use an HTTPS server URL or localhost')
}
const state = () => ({
  server: connection?.server || '',
  isPersistent,
  isWhisperAvailable: Boolean(process.env.WHISPER_MODEL),
})
const request = async (path, method = 'GET', body, config = connection) => {
  if (!config) throw Error('Connect a server first')
  if (
    !/^\/(me|events|upload-status|videos(?:\/[a-f0-9-]{36}(?:\/(?:(?:originals\/(?:screen|camera|microphone|desktop)\/)?parts\/\d+|captions|retry|upload))?)?)$/.test(
      path,
    )
  )
    throw Error('Invalid endpoint')
  const isBinary = body instanceof Uint8Array
  const response = await fetch(config.server + '/api' + path, {
    method,
    redirect: 'error',
    signal: AbortSignal.timeout(90000),
    headers: {
      Authorization: 'Bearer ' + config.key,
      ...(body ? { 'Content-Type': isBinary ? 'application/octet-stream' : 'application/json' } : {}),
    },
    body: isBinary ? body : JSON.stringify(body),
  })
  return { status: response.status, data: await response.json() }
}
module.exports = async (handle) => {
  try {
    const { server, secret } = JSON.parse(await readFile(file, 'utf8'))
    checkServer(server)
    isPersistent = await canSave()
    if (isPersistent) {
      const { result: key, shouldReEncrypt: isReEncryptionNeeded } =
        await safeStorage.decryptStringAsync(Buffer.from(secret, 'base64'))
      connection = { server, key }
      if (isReEncryptionNeeded) await save(server, key)
    }
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Could not restore the saved connection', error.message)
  }
  handle('state', state)
  handle('connect', async (server, key) => {
    checkServer(server)
    const config = { server, key }
    const result = await request('/me', 'GET', undefined, config)
    if (result.status !== 200) throw Error('Check the API key for this server')
    isPersistent = await canSave()
    if (isPersistent) await save(server, key)
    if (!isPersistent) await rm(file, { force: true })
    connection = config
    return state()
  })
  handle('disconnect', async () => {
    connection = null
    await rm(file, { force: true })
  })
  handle('readAsset', async (token, asset, isPublic) => {
    if (!connection) throw Error('Connect a server first')
    if (
      typeof token !== 'string' ||
      !/^[a-f0-9-]{36}$/.test(token) ||
      typeof asset !== 'string' ||
      !/^(?:index\.m3u8|part\d+\.ts)$/.test(asset)
    )
      throw Error('Invalid video asset')
    const response = await fetch(connection.server + '/api/watch/' + token + '/' + asset, {
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
      headers: isPublic ? {} : { Authorization: 'Bearer ' + connection.key },
    })
    if (!response.ok) throw Error('Playback unavailable')
    return new Uint8Array(await response.arrayBuffer())
  })
  handle('downloadSource', (id, kind, format) => downloadSource(connection, id, kind, format))
  handle('request', (path, method, body) => request(path, method, body))
  handle('open', (path) => {
    if (!/^\/(watch\/[a-f0-9-]{36})?$/.test(path)) throw Error('Unknown page')
    return shell.openExternal(connection.server + path)
  })
}
