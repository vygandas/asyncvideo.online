import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync, verify } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

const load = createRequire(import.meta.url)
const { readManifest, releaseVersion } = load('../apps/desktop/src/release-manifest.cjs')
const { releaseConfig } = load('../apps/desktop/release.config.cjs')
const { signRelease } = load('../scripts/release-signing.mjs')
const keys = generateKeyPairSync('ed25519')
const feed = {
  repository: 'example/asyncvideo',
  publicKey: keys.publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
}
const env = {
  GITHUB_REF_NAME: 'v1.2.3',
  GITHUB_REPOSITORY: feed.repository,
  UPDATE_PUBLIC_KEY: feed.publicKey,
}

test('release settings fail closed for absent credentials, invalid keys and unstable tags', () => {
  for (const tag of ['1.2.3', 'v1.2.3-rc', 'v01.2.3', 'v0.0.1+metadata'])
    assert.throws(() => releaseVersion(tag))
  assert.throws(() => releaseConfig(env, 'darwin'), /CSC_LINK/)
  assert.throws(() => releaseConfig(env, 'win32'), /AZURE_TENANT_ID/)
  assert.throws(() => releaseConfig({ ...env, UPDATE_PUBLIC_KEY: '' }, 'linux'), /UPDATE_PUBLIC_KEY/)
  assert.throws(() => releaseConfig({ ...env, UPDATE_PUBLIC_KEY: 'bad' }, 'linux'))
  assert.deepEqual(releaseConfig(env, 'linux').extraMetadata, { version: '1.2.3', updateFeed: feed })
})

test('Windows uses the Azure CLI session and passes only signing metadata to the builder', () => {
  const azure = {
    AZURE_TENANT_ID: '11111111-1111-4111-8111-111111111111',
    AZURE_CLIENT_ID: '22222222-2222-4222-8222-222222222222',
    AZURE_ENDPOINT: 'https://wus2.codesigning.azure.net/',
    AZURE_ACCOUNT: 'example',
    AZURE_PROFILE: 'desktop',
    WIN_PUBLISHER_NAME: 'Example Publisher',
  }
  const windows = { ...env, ...azure }
  for (const name of Object.keys(azure))
    assert.throws(() => releaseConfig({ ...windows, [name]: '  ' }, 'win32'), new RegExp(name))
  for (const endpoint of [
    'http://example.test',
    'https://user@example.test',
    'https://example.test/path',
  ])
    assert.throws(
      () => releaseConfig({ ...windows, AZURE_ENDPOINT: endpoint }, 'win32'),
      /AZURE_ENDPOINT/,
    )

  const config = releaseConfig(windows, 'win32')
  assert.equal(config.forceCodeSigning, true)
  assert.equal(config.win.verifyUpdateCodeSignature, true)
  assert.deepEqual(config.extraMetadata, { version: '1.2.3', updateFeed: feed })
  assert.deepEqual(config.win.azureSignOptions, {
    endpoint: azure.AZURE_ENDPOINT,
    codeSigningAccountName: azure.AZURE_ACCOUNT,
    certificateProfileName: azure.AZURE_PROFILE,
    publisherName: azure.WIN_PUBLISHER_NAME,
  })
})

test('release signing checks the exact installer inventory and binds assets to this repository', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'asyncvideo-release-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  const sign = (key = keys.privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64')) =>
    signRelease({ ...env, UPDATE_SIGNING_KEY: key }, folder)
  await assert.rejects(sign(''), /UPDATE_SIGNING_KEY/)
  await assert.rejects(sign(), /Missing or unexpected/)
  const base = 'Asyncvideo-1.2.3'
  for (const name of [
    base + '.AppImage',
    base + '.exe',
    base + '.exe.blockmap',
    base + '-server-linux-amd64.tar.gz',
    base + '-arm64.dmg',
    base + '-arm64.zip',
    base + '-arm64.zip.blockmap',
    base + '-x64.dmg',
    base + '-x64.zip',
    base + '-x64.zip.blockmap',
    'latest.yml',
    'latest-linux.yml',
    'latest-mac.yml',
  ])
    await writeFile(join(folder, name), name)
  const other = generateKeyPairSync('ed25519').privateKey.export({ type: 'pkcs8', format: 'der' })
  await assert.rejects(sign(other.toString('base64')), /keys do not match/)
  await sign()
  const envelope = await readFile(join(folder, 'updates.json'), 'utf8')
  const linux = readManifest(envelope, feed, 'linux')
  const name = base + '.AppImage'
  assert.deepEqual(linux.files, [
    { url: name, size: name.length, sha512: createHash('sha512').update(name).digest('base64') },
  ])
  assert.equal(readManifest(envelope, feed, 'win32').files[0].url, base + '.exe')
  assert.equal(readManifest(envelope, feed, 'darwin').files.length, 2)
  assert.throws(() => readManifest(envelope, { ...feed, repository: 'other/project' }))
  const modified = JSON.parse(envelope)
  modified.payload = Buffer.from('{"version":"9.9.9"}').toString('base64')
  assert.throws(() => readManifest(JSON.stringify(modified), feed), /Untrusted/)
  const checksums = await readFile(join(folder, 'SHA256SUMS'))
  assert.ok(checksums.toString().includes('  ' + base + '-server-linux-amd64.tar.gz\n'))
  const signature = await readFile(join(folder, 'SHA256SUMS.sig'))
  assert.ok(verify(null, checksums, keys.publicKey, signature))
  assert.ok(!verify(null, Buffer.from('tampered'), keys.publicKey, signature))
})
