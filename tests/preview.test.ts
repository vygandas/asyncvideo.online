import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test, { type TestContext } from 'node:test'

const { preparePreview } = createRequire(import.meta.url)('../scripts/preview-assets.mjs')
const version = '2.30.4-preview.12'
const tag = 'v' + version
const prefix = 'Asyncvideo-' + version + '-'
const assets = (build: string) => [
  ['Asyncvideo-ubuntu-latest/Asyncvideo-' + build + '.AppImage', 'linux-x64.AppImage'],
  ['Asyncvideo-windows-latest/Asyncvideo Setup ' + build + '.exe', 'windows-x64.exe'],
  ['Asyncvideo-macos-latest/Asyncvideo-' + build + '-arm64.dmg', 'macos-arm64.dmg'],
  ['Asyncvideo-macos-latest/Asyncvideo-' + build + '.dmg', 'macos-x64.dmg'],
  ['Asyncvideo-server-linux-amd64/asyncvideo-server.tar.gz', 'server-linux-amd64.tar.gz'],
]

const fixture = async (t: TestContext, build = version) => {
  const root = await mkdtemp(join(tmpdir(), 'asyncvideo-preview-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const builds = join(root, 'builds')
  for (const [source] of assets(build)) {
    const file = join(builds, source)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, Buffer.concat([Buffer.from([0, 255]), Buffer.from(source)]))
  }
  return { builds, output: join(root, 'preview') }
}

test('preview packaging rejects stable and malformed tags even when the package version matches', async (t) => {
  for (const invalid of [
    '2.30.4',
    '2.30.4-preview.0',
    '2.30.4-preview.01',
    '02.30.4-preview.1',
    '2.030.4-preview.1',
    '2.30.04-preview.1',
    '2.30.4-beta.12',
  ]) {
    const { builds, output } = await fixture(t, invalid)
    await assert.rejects(async () => preparePreview('v' + invalid, invalid, builds, output), invalid)
  }
})

test('preview tag must match the package version including the preview number', async (t) => {
  const { builds, output } = await fixture(t)
  await assert.rejects(async () => preparePreview('v2.30.4-preview.13', version, builds, output))
})

test('every desktop installer and the server archive must be present and nonempty', async (t) => {
  for (const [source] of assets(version)) {
    const { builds, output } = await fixture(t)
    const file = join(builds, source)
    await rm(file)
    await assert.rejects(async () => preparePreview(tag, version, builds, output), source)
    await writeFile(file, '')
    await assert.rejects(async () => preparePreview(tag, version, builds, output + '-empty'), source)
  }
})

test('preview publishes exactly five renamed builds with matching SHA-256 checksums', async (t) => {
  const { builds, output } = await fixture(t)
  for (const name of [
    'Asyncvideo-windows-latest/Asyncvideo Setup ' + version + '.exe.blockmap',
    'Asyncvideo-macos-latest/latest-mac.yml',
    'Asyncvideo-ubuntu-latest/updates.json',
    'Asyncvideo-server-linux-amd64/unrelated.tar.gz',
  ])
    await writeFile(join(builds, name), 'extra')
  await preparePreview(tag, version, builds, output)
  const assetList = assets(version)
  const expectedList = assetList.map(([, suffix]) => prefix + suffix)
  assert.deepEqual((await readdir(output)).sort(), [...expectedList, 'SHA256SUMS'].sort())
  const checksumList: string[] = []
  for (const [source, suffix] of assetList) {
    const file = prefix + suffix
    const bytes = await readFile(join(output, file))
    assert.deepEqual(bytes, await readFile(join(builds, source)))
    checksumList.push(createHash('sha256').update(bytes).digest('hex') + '  ' + file)
  }
  const sums = await readFile(join(output, 'SHA256SUMS'), 'utf8')
  assert.deepEqual(sums.trimEnd().split('\n').sort(), checksumList.sort())
})
