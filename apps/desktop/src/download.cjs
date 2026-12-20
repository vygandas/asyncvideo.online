const { dialog } = require('electron')
const { randomUUID } = require('node:crypto')
const { createWriteStream } = require('node:fs')
const { rename, rm } = require('node:fs/promises')
const { pipeline } = require('node:stream/promises')

const downloadSource = async (connection, id, kind, format) => {
  if (
    !connection ||
    !/^[a-f0-9-]{36}$/.test(id) ||
    !['screen', 'camera', 'microphone', 'desktop'].includes(kind) ||
    !['mp4', 'webm', 'ogg'].includes(format)
  )
    throw Error('Invalid original file')
  const { canceled: isCanceled, filePath } = await dialog.showSaveDialog({
    title: 'Save original ' + kind,
    defaultPath: id + '-' + kind + '.' + format,
  })
  if (isCanceled || !filePath) return
  const response = await fetch(connection.server + '/api/videos/' + id + '/originals/' + kind, {
    headers: { Authorization: 'Bearer ' + connection.key },
    redirect: 'error',
  })
  if (!response.ok || !response.body)
    throw Error('Original unavailable. Check your connection and account.')
  const temp = filePath + '.' + randomUUID() + '.part'
  try {
    await pipeline(response.body, createWriteStream(temp, { mode: 0o600, flags: 'wx' }))
    await rename(temp, filePath)
  } finally {
    await rm(temp, { force: true })
  }
}
module.exports = downloadSource
