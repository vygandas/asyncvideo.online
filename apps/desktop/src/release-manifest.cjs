const { createPublicKey, verify } = require('node:crypto')

const releaseVersion = (tag) => {
  if (typeof tag !== 'string' || !/^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(tag))
    throw Error('A stable vX.Y.Z tag is required')
  return tag.slice(1)
}

const releaseKey = (value) => {
  const key = createPublicKey({ format: 'der', type: 'spki', key: Buffer.from(value, 'base64') })
  if (key.asymmetricKeyType !== 'ed25519') throw Error('Expected an Ed25519 update key')
  return key
}

const readFeed = (repository, publicKey) => {
  if (!/^[\w-]+\/[\w.-]+$/.test(repository)) throw Error('Invalid release repository')
  releaseKey(publicKey)
  return { repository, publicKey }
}

const readManifest = (envelope, feed, platform = process.platform) => {
  const { payload, signature } = JSON.parse(envelope)
  const data = Buffer.from(payload, 'base64')
  if (!verify(null, data, releaseKey(feed.publicKey), Buffer.from(signature, 'base64')))
    throw Error('Untrusted release')
  const { tag, repository, files } = JSON.parse(data.toString('utf8'))
  if (repository !== feed.repository) throw Error('Different release repository')
  const version = releaseVersion(tag)
  const suffixList = { linux: ['.AppImage'], win32: ['.exe'], darwin: ['-x64.zip', '-arm64.zip'] }[
    platform
  ]
  if (!suffixList) throw Error('Unsupported platform')
  const fileList = suffixList.map((suffix) => {
    const url = 'Asyncvideo-' + version + suffix
    const { sha512, size } = files[url]
    if (
      typeof sha512 !== 'string' ||
      !/^[a-zA-Z0-9+/]{86}==$/.test(sha512) ||
      !Number.isSafeInteger(size) ||
      size <= 0
    )
      throw Error('Invalid release file')
    return { url, sha512, size }
  })
  return { version, files: fileList }
}

module.exports = { readFeed, readManifest, releaseKey, releaseVersion }
