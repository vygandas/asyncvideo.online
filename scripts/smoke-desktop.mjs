import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron as electron } from 'playwright'

const mac = process.arch === 'arm64' ? 'mac-arm64' : 'mac'
const isRelease = process.env.GITHUB_REF_TYPE === 'tag'
const isImage = isRelease && process.platform === 'linux'
const executable = {
  darwin: mac + '/Asyncvideo.app/Contents/MacOS/Asyncvideo',
  win32: 'win-unpacked/Asyncvideo.exe',
  linux: isImage
    ? 'Asyncvideo-' + process.env.GITHUB_REF_NAME.slice(1) + '.AppImage'
    : 'linux-unpacked/asyncvideo',
}[process.platform]
const profile = await mkdtemp(join(tmpdir(), 'asyncvideo-update-smoke-'))
const app = await electron.launch({
  executablePath: resolve(process.argv[2] || 'apps/desktop/dist', executable),
  args: ['--user-data-dir=' + profile, '--disable-gpu'],
  env: isImage ? { ...process.env, APPIMAGE_EXTRACT_AND_RUN: '1' } : process.env,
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
  const isPackaged = await app.evaluate(({ app: runtime }) => {
    const load = process.getBuiltinModule('module').createRequire(runtime.getAppPath() + '/package.json')
    const { ReleaseProvider } = load('./src/release-provider.cjs')
    return runtime.isPackaged && typeof ReleaseProvider === 'function'
  })
  assert.ok(isPackaged)
  await page.getByLabel('Server URL').waitFor()
  await page.getByRole('button', { name: 'Preferences' }).click()
  const automatic = page.getByRole('checkbox', { name: 'Automatically check GitHub for updates' })
  if (isRelease) {
    assert.equal(await automatic.isChecked(), false)
    await page.evaluate(() => window.recorder.updateBusy(true))
    await page.waitForFunction(() => document.querySelector('.desktop-update-button').disabled)
    await page.evaluate(() => window.recorder.updateBusy(false))
    await page.waitForFunction(() => !document.querySelector('.desktop-update-button').disabled)
  }
  if (!isRelease) assert.equal(await automatic.count(), 0)
  await page.getByRole('button', { name: 'Save settings' }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.deepEqual(errorList, [])
} finally {
  await app.close()
  await rm(profile, { recursive: true, force: true, maxRetries: 3 })
}
