import assert from 'node:assert/strict'
import { stat } from 'node:fs/promises'
import type { Page } from 'playwright'
import { videoSchema } from '@asyncvideo/contracts/video.model'

const start = async (page: Page, title: string) => {
  await page.getByRole('button', { name: 'New recording' }).click()
  await page.getByLabel('Video title').fill(title)
  await page.getByLabel('Keep separate sources').check()
  await page.getByLabel('Microphone', { exact: true }).selectOption('off')
  await page.getByText('Choose screen & record').click()
  await page.getByText('Stop & share').waitFor()
}

export const checkCaptureGuards = async (page: Page) => {
  await page.reload()
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText())
  const previous = await clipboard()
  let uploads = 0
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/videos')) uploads++
  })
  await page.evaluate(() => {
    const recorder = window.MediaRecorder
    const handler: ProxyHandler<typeof MediaRecorder> = {}
    handler.construct = (target, argumentList) => {
      const encoder = Reflect.construct(target, argumentList)
      window.MediaRecorder = recorder
      setTimeout(() => encoder.stop(), 1200)
      return encoder
    }
    window.MediaRecorder = new Proxy(recorder, handler)
  })
  await start(page, 'Interrupted capture')
  const interrupted = page.getByRole('alert').filter({ hasText: 'video encoder stopped unexpectedly' })
  await interrupted.waitFor()
  await page.reload()
  await interrupted.waitFor()
  assert.equal(uploads, 0)
  assert.equal(await clipboard(), previous)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save screen' }).click()
  assert.ok((await stat(await (await download).path())).size > 0)
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Discard local copy' }).click()
  await interrupted.waitFor({ state: 'hidden' })

  await page.route(/\/api\/videos\/[a-f0-9-]+$/, async (route) => {
    const response = await route.fetch()
    const video = videoSchema.parse(await response.json())
    await route.fulfill({
      response,
      json: video.status === 'ready' ? { ...video, duration: 0.25 } : video,
    })
  })
  await start(page, 'Short playback')
  await page.waitForTimeout(3200)
  await page.getByText('Stop & share').click()
  const short = page.getByRole('alert').filter({ hasText: 'The server video is only' })
  await short.waitFor()
  await page.reload()
  await short.waitFor()
  assert.equal(uploads, 1)
  assert.equal(await clipboard(), previous)
  assert.equal(await page.getByRole('button', { name: 'Retry upload' }).count(), 0)
  const backup = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save local copy' }).click()
  assert.ok((await stat(await (await backup).path())).size > 0)
  await page.screenshot({ path: 'test-results/short-playback.png' })
}
