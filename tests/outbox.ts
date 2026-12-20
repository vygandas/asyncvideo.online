import { videoSchema } from '@asyncvideo/contracts/video.model'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import type { Page } from 'playwright'
import { waitForPurge } from './wait-for-purge.util.ts'

export const checkOutbox = async (library: Page, origin: string, source: Buffer, schema: string) => {
  const page = await library.context().newPage()
  const errorList: string[] = []
  page.on('pageerror', (error) => errorList.push(error.message))
  page.setDefaultTimeout(15000)
  await page.goto(origin)
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText())
  const previous = await clipboard()
  const list = async () =>
    videoSchema.array().parse(await (await page.request.get(origin + '/api/videos')).json())
  const upload = async (title: string) => {
    await page.getByRole('button', { name: 'Upload', exact: true }).click()
    await page.locator('.upload-file-input').setInputFiles({
      name: title + '.mp4',
      mimeType: 'video/mp4',
      buffer: source,
    })
  }
  const download = async () => {
    const saved = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Save local copy' }).click()
    assert.deepEqual(await readFile(await (await saved).path()), source)
  }
  let parts = 0
  let reservations = 0
  page.on('request', (request) => {
    if (request.method() === 'PUT' && request.url().includes('/parts/')) parts++
    if (request.method() === 'POST' && request.url().endsWith('/api/videos')) reservations++
  })
  const retry = page.getByRole('button', { name: 'Retry upload' })
  const kept = page.getByText(/Could not verify playback/)
  const path = /\/api\/watch\/[^/]+\/(?:index\.m3u8|part\d+\.ts)$/
  let asset = 'index.m3u8'
  await page.route(path, async (route) => {
    assert.equal(route.request().headers().cookie, undefined)
    if (
      route
        .request()
        .url()
        .endsWith('/' + asset)
    )
      return route.fulfill({ status: 404 })
    await route.continue()
  })
  await upload('Unavailable media')
  await kept.waitFor()
  const original = (await list()).find((video) => video.title === 'Unavailable media')
  assert.equal(original?.status, 'ready')
  const uploaded = parts
  assert.ok(uploaded > 0)
  for (const name of ['part00000.ts', 'part00002.ts']) {
    asset = name
    await page.reload()
    await kept.waitFor()
    await download()
    assert.equal(await clipboard(), previous)
    assert.equal(parts, uploaded)
  }
  await page.unroute(path)
  let allowPlayback: () => void = () => {
    throw Error('Playback was not requested')
  }
  const pending = new Promise<void>((resolve) => {
    allowPlayback = resolve
  })
  const playlist = '**/api/watch/' + original.token + '/index.m3u8'
  await page.route(playlist, async (route) => {
    await pending
    await route.continue()
  })
  const checking = page.waitForRequest(playlist)
  await retry.click()
  await checking
  const second = await page.context().newPage()
  let reads = 0
  second.on('request', (request) => {
    if (path.test(request.url()) || request.url().endsWith('/api/videos/' + original.id)) reads++
  })
  await second.goto(origin)
  await second.locator('.pending-recording').waitFor()
  await page.bringToFront()
  allowPlayback()
  await page.getByText('Video ready. Link copied!').waitFor()
  await page.locator('.pending-recording').waitFor({ state: 'hidden' })
  await second.locator('.pending-recording').waitFor({ state: 'hidden' })
  assert.equal(reads, 0)
  assert.equal(reservations, 1)
  await second.close()
  const link = origin + '/watch/' + original.token
  assert.equal(await clipboard(), link)
  assert.equal(parts, uploaded)
  assert.deepEqual(
    (await list()).filter((video) => video.title === original.title).map((video) => video.id),
    [original.id],
  )

  let isChanged = false
  await page.route('**/api/watch/*/part00002.ts', async (route) => {
    const response = await route.fetch()
    if (!isChanged) {
      const current = (await list()).find((video) => video.title === 'Changed access')
      assert.ok(current)
      assert.ok(
        (
          await library.request.patch(origin + '/api/videos/' + current.id, {
            data: { access: 'private' },
          })
        ).ok(),
      )
      isChanged = true
    }
    await route.fulfill({ response })
  })
  await upload('Changed access')
  await kept.waitFor()
  assert.ok(isChanged)
  await download()
  await retry.click()
  await page.locator('.pending-recording').waitFor({ state: 'hidden' })
  assert.equal(await clipboard(), link)
  await page.unroute('**/api/watch/*/part00002.ts')

  const statusPath = /\/api\/videos\/[0-9a-f-]{36}$/
  await page.route(statusPath, (route) => route.abort())
  await upload('Deleted on another device')
  await page.getByText(/Offline/).waitFor()
  await library
    .getByRole('article')
    .filter({ hasText: 'Deleted on another device' })
    .getByRole('button', { name: 'Copy link' })
    .waitFor()
  const deleted = (await list()).find((video) => video.title === 'Deleted on another device')
  assert.equal(deleted?.status, 'ready')
  const before = parts
  const card = library.getByRole('article').filter({ hasText: deleted.title })
  const edit = card.getByRole('button', { name: 'Manage video' })
  await library.bringToFront()
  await edit.click()
  await library.getByRole('button', { name: 'Revoke link & make private' }).click()
  await card.getByText(/private/).waitFor()
  await edit.click()
  library.once('dialog', (dialog) => dialog.accept())
  await library.getByRole('button', { name: 'Delete video' }).click()
  await card.waitFor({ state: 'hidden' })
  await page.bringToFront()
  await waitForPurge(schema, deleted.id)
  await page.unroute(statusPath)
  await page.reload()
  const stopped = page.getByRole('alert').filter({ hasText: 'Server copy deleted' })
  await stopped.waitFor()
  const attempts = reservations
  assert.equal(attempts, 3)
  await page.reload()
  await stopped.waitFor()
  await download()
  assert.equal(reservations, attempts)
  assert.equal(parts, before)
  assert.equal(await retry.count(), 0)
  assert.equal(await clipboard(), link)
  assert.equal(
    (await list()).some((video) => video.id === deleted.id),
    false,
  )
  assert.equal((await fetch(origin + '/api/watch/' + deleted.token)).status, 404)
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Discard local copy' }).click()
  await stopped.waitFor({ state: 'hidden' })
  assert.deepEqual(errorList, [])
  await page.close()
  await library.bringToFront()
}
