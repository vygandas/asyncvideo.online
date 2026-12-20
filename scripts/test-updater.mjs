import assert from 'node:assert/strict'
import { generateKeyPairSync, sign, createHash } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron } from 'playwright'
import { buildRelease } from '../apps/desktop/release.cjs'

if (process.platform !== 'linux') throw Error('Run the AppImage update smoke test on Linux')
const output = await mkdtemp(join(tmpdir(), 'asyncvideo-update-'))
const keys = generateKeyPairSync('ed25519')
const repository = 'example/asyncvideo'
const data = Buffer.from(
  JSON.stringify({
    repository,
    tag: 'v1.0.1',
    files: {
      'Asyncvideo-1.0.1.AppImage': {
        size: 4,
        sha512: createHash('sha512').update('test').digest('base64'),
      },
    },
  }),
)
const payload = data.toString('base64')
const signature = sign(null, data, keys.privateKey).toString('base64')

try {
  await buildRelease(
    {
      GITHUB_REF_NAME: 'v1.0.0',
      GITHUB_REPOSITORY: repository,
      UPDATE_PUBLIC_KEY: keys.publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    },
    output,
  )
  const app = await electron.launch({
    executablePath: join(output, 'Asyncvideo-1.0.0.AppImage'),
    args: ['--user-data-dir=' + join(output, 'profile'), '--disable-gpu'],
    env: { ...process.env, APPIMAGE_EXTRACT_AND_RUN: '1' },
    timeout: 30000,
  })
  try {
    const page = await app.firstWindow({ timeout: 15000 })
    page.setDefaultTimeout(10000)
    const errorList = []
    page.on('pageerror', (error) => errorList.push(error.message))
    page.on('console', (entry) => {
      if (['error', 'warning'].includes(entry.type())) errorList.push(entry.text())
    })
    await app.evaluate(
      (_, envelope) => {
        let count = 0
        globalThis.fetch = async (url) => {
          if (url !== 'https://github.com/example/asyncvideo/releases/latest/download/updates.json')
            throw Error('Unexpected update URL')
          count++
          return Response.json(count === 1 ? { ...envelope, payload: 'e30=' } : envelope)
        }
      },
      { payload, signature },
    )
    const preferences = page.getByRole('button', { name: 'Preferences' })
    await preferences.click()
    const automatic = page.getByRole('checkbox', { name: 'Automatically check GitHub for updates' })
    assert.equal(await automatic.isChecked(), false)
    const status = () => page.evaluate(() => window.recorder.update('status'))
    assert.equal((await status()).phase, 'idle')
    await page.getByRole('button', { name: 'Check for updates' }).click()
    await page.getByText('Could not verify or install the update.', { exact: false }).waitFor()
    assert.equal((await status()).phase, 'failed')
    await page.getByRole('button', { name: 'Try again' }).click()
    const download = page.getByRole('button', { name: 'Download 1.0.1' })
    await download.waitFor()
    assert.equal((await status()).phase, 'available')
    await page.evaluate(() => window.recorder.updateBusy(true))
    await page.waitForFunction(() => document.querySelector('.desktop-update-button').disabled)
    assert.equal(await download.isEnabled(), false)
    await page.evaluate(() => window.recorder.updateBusy(false))
    await automatic.check()
    await page.getByRole('button', { name: 'Save settings' }).click()
    await preferences.click()
    assert.equal(await automatic.isChecked(), true)
    assert.equal((await status()).phase, 'available')
    assert.deepEqual(errorList, [])
    console.log('Packaged opt-in, manifest rejection, signed update and activity guard passed')
  } finally {
    await app.close()
  }
} finally {
  await rm(output, { recursive: true, force: true })
}
