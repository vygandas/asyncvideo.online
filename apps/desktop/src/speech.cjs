const { appendFile, mkdtemp, readFile, rm } = require('node:fs/promises')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const run = require('node:util').promisify(require('node:child_process').execFile)
let speechDir
module.exports = async (bytes) => {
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
}
