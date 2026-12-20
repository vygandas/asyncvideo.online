import { checkUploadControls } from './upload-controls.ts'
import { checkOutbox } from './outbox.ts'
import { checkCaptureGuards } from './capture-guard'
import { checkRecovery } from './recovery'
import { checkSeparateSources } from './source-recording'
import { checkCamera } from './camera'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium, type Page } from 'playwright'

export const checkBrowser = async (
  origin: string,
  email: string,
  password: string,
  token: string,
  source: Buffer,
  schema: string,
) => {
  const browser = await chromium.launch({
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  })
  const errorList: string[] = []
  const desktop = { width: 1360, height: 840 }
  const mobile = { width: 390, height: 844 }
  const setup = (page: Page) => {
    page.setDefaultTimeout(15000)
    page.on('pageerror', (e) => errorList.push(e.message))
    page.on('console', (e) => {
      if (['error', 'warning'].includes(e.type()))
        errorList.push(e.text().slice(0, 200) + ' at ' + e.location().url)
    })
  }
  await mkdir('test-results', { recursive: true })
  try {
    const context = await browser.newContext({
      viewport: desktop,
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    const page = await context.newPage()
    setup(page)
    await page.goto(origin)
    const login = page.getByRole('button', { name: 'Sign in' })
    await login.waitFor()
    await page.screenshot({ path: 'test-results/sign-in.png' })
    await page.getByLabel('Email address').fill(email)
    await page.locator('input[name=password]').fill(password)
    await login.click()
    await page.getByText('Your first video starts here').waitFor()
    await page.screenshot({ path: 'test-results/library.png' })
    await page.getByRole('button', { name: 'New recording' }).click()
    await page.getByLabel('Video title').fill('Browser recording')
    await page.getByText('Choose screen & record').click()
    await page.getByText('Pause', { exact: true }).click()
    await page.getByText('Resume', { exact: true }).click()
    await page.waitForTimeout(1400)
    await page.context().setOffline(true)
    await page.getByText('Stop & share').click()
    await page.getByText(/Offline/).waitFor()
    await page.context().setOffline(false)
    await page.reload()
    await page.getByRole('button', { name: 'Copy link' }).waitFor()
    await page.screenshot({ path: 'test-results/recording.png' })
    const other = await page.context().newPage()
    setup(other)
    await other.goto(origin)
    await other.getByText('Browser recording', { exact: true }).waitFor()
    await page.getByRole('button', { name: 'Manage video' }).click()
    await page.getByLabel('Video title').fill('Revised recording')
    await page.getByRole('button', { name: 'Rename' }).click()
    await other.getByText('Revised recording', { exact: true }).waitFor({ timeout: 5000 })
    await other.close()
    await page.getByRole('button', { name: 'Users' }).click()
    await page.getByText('team@example.test').waitFor()
    await page.getByRole('button', { name: 'Branding' }).click()
    await page.getByLabel('Organization name').fill('Northwind')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await page.getByText('Branding saved').waitFor()
    await page.getByRole('button', { name: 'Analytics' }).click()
    await page.getByText('Average per play').waitFor()
    await page.getByRole('button', { name: 'API keys' }).click()
    await page.getByRole('button', { name: 'Create API key' }).click()
    await page.getByLabel('Device name').fill('Test')
    await page.getByRole('button', { name: 'Create key' }).click()
    await page.getByRole('button', { name: 'Copy key' }).click()
    await page.getByText('Test', { exact: true }).waitFor()
    await page.setViewportSize(mobile)
    await page.getByRole('button', { name: 'My videos' }).click()
    await page.screenshot({ path: 'test-results/mobile.png' })
    const viewer = await browser.newPage({ viewport: mobile })
    setup(viewer)
    await viewer.goto(origin + '/watch/' + token)
    await viewer.getByText('Northwind').waitFor()
    const player = viewer.locator('video')
    await player.waitFor()
    await player.evaluate(async (el: HTMLVideoElement) => {
      await el.play()
    })
    await viewer.waitForFunction(() => document.querySelector('video')!.currentTime > 0.4)
    await viewer.screenshot({ path: 'test-results/player.png' })
    await viewer.locator('select').selectOption('1.5')
    assert.equal(await player.evaluate((el: HTMLVideoElement) => el.playbackRate), 1.5)
    await player.evaluate((el: HTMLVideoElement) => {
      el.currentTime = 8.5
    })
    await viewer.waitForFunction(() => {
      const video = document.querySelector('video')
      return video && !video.seeking && video.currentTime > 9
    })
    await page.setViewportSize(desktop)
    await page.bringToFront()
    await context.grantPermissions(['clipboard-read', 'clipboard-write', 'camera', 'microphone'])
    await checkCamera(page, origin)
    await checkSeparateSources(page, origin)
    await page.reload()
    await checkOutbox(page, origin, source, schema)
    await checkUploadControls(page, origin, source)
    await checkCaptureGuards(page)
    await checkRecovery(page)
    assert.deepEqual(errorList, [])
  } finally {
    await browser.close()
  }
}
