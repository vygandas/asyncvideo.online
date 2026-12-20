import { createHash, createPrivateKey, sign, verify } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { readFeed, releaseKey, releaseVersion } from '../apps/desktop/src/release-manifest.cjs'

export const signRelease = async (env, folder) => {
  const {
    GITHUB_REF_NAME: tag,
    GITHUB_REPOSITORY: repository,
    UPDATE_PUBLIC_KEY: publicKey,
    UPDATE_SIGNING_KEY,
  } = env
  const version = releaseVersion(tag)
  const feed = readFeed(repository, publicKey)
  if (!UPDATE_SIGNING_KEY) throw Error('Missing release setting UPDATE_SIGNING_KEY')
  const key = createPrivateKey({
    format: 'der',
    type: 'pkcs8',
    key: Buffer.from(UPDATE_SIGNING_KEY, 'base64'),
  })
  const signed = (bytes) => {
    const signature = sign(null, bytes, key)
    if (!verify(null, bytes, releaseKey(feed.publicKey), signature))
      throw Error('Update keys do not match')
    return signature
  }
  const fileList = (await readdir(folder)).sort()
  const base = 'Asyncvideo-' + version
  const requiredList = [
    base + '.AppImage',
    base + '.exe',
    base + '.exe.blockmap',
    ...['x64', 'arm64'].flatMap((arch) =>
      ['.dmg', '.zip', '.zip.blockmap'].map((ext) => base + '-' + arch + ext),
    ),
    'latest.yml',
    'latest-mac.yml',
    'latest-linux.yml',
  ].sort()
  if (JSON.stringify(fileList) !== JSON.stringify(requiredList))
    throw Error('Missing or unexpected release files. Expected ' + requiredList.join(', '))
  const files = {}
  let checksums = ''
  for (const name of fileList) {
    const sha256 = createHash('sha256')
    const sha512 = createHash('sha512')
    let size = 0
    for await (const chunk of createReadStream(join(folder, name))) {
      sha256.update(chunk)
      sha512.update(chunk)
      size += chunk.length
    }
    if (!size) throw Error('Empty release file ' + name)
    files[name] = { size, sha512: sha512.digest('base64') }
    checksums += sha256.digest('hex') + '  ' + name + '\n'
  }
  const data = Buffer.from(JSON.stringify({ tag, repository, files }))
  const envelope = { payload: data.toString('base64'), signature: signed(data).toString('base64') }
  await writeFile(join(folder, 'updates.json'), JSON.stringify(envelope))
  await writeFile(join(folder, 'SHA256SUMS'), checksums)
  await writeFile(join(folder, 'SHA256SUMS.sig'), signed(Buffer.from(checksums)))
}
