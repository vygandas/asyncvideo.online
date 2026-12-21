import { createPrivateKey, sign, verify } from 'node:crypto'
import { readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { readFeed, releaseKey, releaseVersion } from '../apps/desktop/src/release-manifest.cjs'
import { releaseDigests } from './release-digests.mjs'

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
    base + '-server-linux-amd64.tar.gz',
    ...['x64', 'arm64'].flatMap((arch) =>
      ['.dmg', '.zip', '.zip.blockmap'].map((ext) => base + '-' + arch + ext),
    ),
    'latest.yml',
    'latest-mac.yml',
    'latest-linux.yml',
  ].sort()
  if (JSON.stringify(fileList) !== JSON.stringify(requiredList))
    throw Error('Missing or unexpected release files. Expected ' + requiredList.join(', '))
  const { files, checksums } = await releaseDigests(folder, fileList)
  const data = Buffer.from(JSON.stringify({ tag, repository, files }))
  const envelope = { payload: data.toString('base64'), signature: signed(data).toString('base64') }
  await writeFile(join(folder, 'updates.json'), JSON.stringify(envelope))
  await writeFile(join(folder, 'SHA256SUMS'), checksums)
  await writeFile(join(folder, 'SHA256SUMS.sig'), signed(Buffer.from(checksums)))
}
