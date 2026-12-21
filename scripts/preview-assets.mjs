import { copyFile, lstat, mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { releaseVersion } from '../apps/desktop/src/release-manifest.cjs'
import { releaseDigests } from './release-digests.mjs'

export const preparePreview = async (tag, version, builds, output) => {
  const match = /^(.+)-preview\.[1-9]\d*$/.exec(tag)
  if (!match || tag !== 'v' + version) throw Error('Expected the desktop package preview tag')
  releaseVersion(match[1])
  const base = 'Asyncvideo-' + version
  const assetList = [
    ['ubuntu-latest', base + '.AppImage', 'linux-x64.AppImage'],
    ['windows-latest', 'Asyncvideo Setup ' + version + '.exe', 'windows-x64.exe'],
    ['macos-latest', base + '-arm64.dmg', 'macos-arm64.dmg'],
    ['macos-latest', base + '.dmg', 'macos-x64.dmg'],
    ['server-linux-amd64', 'asyncvideo-server.tar.gz', 'server-linux-amd64.tar.gz'],
  ].map(([runner, file, suffix]) => ({
    source: join(builds, 'Asyncvideo-' + runner, file),
    name: base + '-' + suffix,
  }))
  for (const { source } of assetList) {
    const stat = await lstat(source)
    if (!stat.isFile() || !stat.size) throw Error('Invalid preview file ' + source)
  }
  await mkdir(dirname(output), { recursive: true })
  await mkdir(output)
  for (const { source, name } of assetList) await copyFile(source, join(output, name))
  const { checksums } = await releaseDigests(output, assetList.map(({ name }) => name).sort())
  await writeFile(join(output, 'SHA256SUMS'), checksums)
}
