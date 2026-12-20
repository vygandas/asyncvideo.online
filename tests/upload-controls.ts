import assert from 'node:assert/strict'
import type { Page } from 'playwright'
import { uploadStatusSchema } from '@asyncvideo/contracts/upload-status.model'
import { videoSchema } from '@asyncvideo/contracts/video.model'

export const checkUploadControls = async (library: Page, origin: string, source: Buffer) => {
  const page = await library.context().newPage()
  const errorList: string[] = []
  page.on('pageerror', (error) => errorList.push(error.message))
  page.setDefaultTimeout(15000)
  const statusUrl = origin + '/api/upload-status'
  const readStatus = async () =>
    uploadStatusSchema.parse(await (await page.request.get(statusUrl)).json())
  const list = async () =>
    videoSchema.array().parse(await (await page.request.get(origin + '/api/videos')).json())
  const before = await readStatus()
  const originalList = (await list()).map((item) => item.id)
  let isStalled = true
  await page.route(statusUrl, async (route) => {
    const response = await route.fetch()
    const status = uploadStatusSchema.parse(await response.json())
    await route.fulfill({
      response,
      json: isStalled
        ? { ...status, queuedCount: 1, oldestQueuedSeconds: 82, isStalled: true, workerAgeSeconds: 76 }
        : status,
    })
  })
  let attempts = 0
  await page.route('**/parts/0', (route) => {
    attempts++
    return route.abort()
  })
  await page.goto(origin)
  const stall = page.getByText(/Processing delayed/)
  await stall.waitFor()
  await page.getByText(/oldest 01:22/).waitFor()
  await page.screenshot({ path: 'test-results/processing-delay.png' })
  isStalled = false
  const upload = async (title: string) => {
    await page.getByRole('button', { name: 'Upload', exact: true }).click()
    await page
      .locator('.upload-file-input')
      .setInputFiles({ name: title + '.mp4', mimeType: 'video/mp4', buffer: source })
    await page.getByText(/Offline/).waitFor()
    assert.equal((await readStatus()).availableBytes, before.availableBytes - source.length)
  }
  await upload('Cancel this transfer')
  await stall.waitFor({ state: 'hidden' })
  const cancel = page.getByRole('button', { name: 'Cancel server upload' })
  await cancel.waitFor()
  const approve = async () => {
    page.once('dialog', (dialog) => dialog.accept())
    await cancel.click()
  }
  await approve()
  const held = page.getByText(/Server upload cancelled/)
  await held.waitFor()
  assert.equal((await readStatus()).availableBytes, before.availableBytes)
  await page.reload()
  await held.waitFor()
  assert.equal(attempts, 1)
  assert.equal(await page.getByRole('button', { name: 'Retry upload' }).count(), 0)
  const discard = async () => {
    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Discard local copy' }).click()
    await page.locator('.pending-recording').waitFor({ state: 'hidden' })
  }
  await discard()
  await upload('Keep server reservation')
  await discard()
  const card = page.getByRole('article').filter({ hasText: 'Keep server reservation' })
  await card.waitFor()
  assert.equal((await readStatus()).usedBytes, before.usedBytes + source.length)
  await approve()
  await card.waitFor({ state: 'hidden' })
  assert.equal((await readStatus()).usedBytes, before.usedBytes)
  assert.deepEqual(
    (await list()).map((item) => item.id),
    originalList,
  )
  assert.equal(attempts, 2)
  await page.unroute(statusUrl)
  await page.route(statusUrl, async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, json: { ...before, maxFileBytes: 1024 } })
  })
  await page.reload()
  await page.getByRole('button', { name: 'New recording' }).click()
  await page.getByLabel('Video title').fill('Limit warning')
  await page.getByText('Choose screen & record').click()
  await page.getByText(/A file is over the upload limit/).waitFor()
  await page.screenshot({ path: 'test-results/recording-limit.png' })
  await page.getByText('Stop & share').click()
  await page.getByText(/Offline/).waitFor()
  await approve()
  await held.waitFor()
  await discard()
  assert.equal((await readStatus()).availableBytes, before.availableBytes)
  assert.equal(attempts, 3)
  assert.deepEqual(errorList, [])
  await page.close()
  await library.bringToFront()
}
