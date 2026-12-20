import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { ElectronApplication, Locator, Page } from 'playwright'
import { videoSchema } from '@asyncvideo/contracts/video.model'
import { checkTiming, recordBeforeCrash, startCapture } from './recovery'
import { verifyFile, verifyTones } from './source-media'

export const connectRecorder = async (page: Page, origin: string, key: string) => {
  await page.getByLabel('Server URL').fill(origin)
  await page.getByLabel('API key', { exact: true }).fill(key)
  await page.getByRole('button', { name: 'Connect' }).click()
  await page.getByText('Choose screen & record').waitFor()
}

const saveTrack = async (app: ElectronApplication, card: Locator, kind: string, target: string) => {
  const saved = app.evaluate(
    ({ session }, file) =>
      new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('Local export timed out')), 10000)
        session.defaultSession.once('will-download', (_, item) => {
          item.setSavePath(file)
          item.once('done', (_, state) => {
            clearTimeout(timer)
            resolve(state)
          })
        })
      }),
    target,
  )
  await card.getByRole('button', { name: 'Save ' + kind }).click()
  assert.equal(await saved, 'completed')
  return readFile(target)
}

const pendingIds = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const request = indexedDB.open('asyncvideo')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const keys = db.transaction('outbox').objectStore('outbox').getAllKeys()
          db.close()
          keys.onerror = () => reject(keys.error)
          keys.onsuccess = () => resolve(keys.result.map(String))
        }
      }),
  )

const disconnect = async (page: Page) => {
  await page.getByRole('button', { name: 'Disconnect' }).click()
  await page.getByLabel('Server URL').waitFor()
  assert.equal(await page.locator('.local-recording').count(), 0)
}

const pausedUpload = (page: Page) =>
  page.locator('.local-recording').filter({ hasText: 'Stopped offline' })

export const checkDesktopRecovery = async (
  launch: () => Promise<ElectronApplication>,
  origin: string,
  key: string,
  folder: string,
  otherKey: string,
) => {
  const first = await launch()
  let elapsed = 0
  try {
    const recorder = await first.firstWindow({ timeout: 10000 })
    recorder.setDefaultTimeout(10000)
    await connectRecorder(recorder, origin, key)
    elapsed = await recordBeforeCrash(recorder)
  } finally {
    const process = first.process()
    const exit = once(process, 'exit')
    process.kill('SIGKILL')
    await exit
  }
  const second = await launch()
  let id = ''
  try {
    const page = await second.firstWindow({ timeout: 10000 })
    page.setDefaultTimeout(10000)
    await page.getByLabel('Server URL').waitFor()
    const draft = page.locator('.local-recording').filter({ hasText: 'Recovery check' })
    await draft.waitFor()
    assert.equal(await draft.locator('.local-save-button').count(), 5)
    assert.equal(await draft.getByRole('button', { name: 'Discard draft' }).count(), 0)
    await page.screenshot({ path: 'test-results/recovered-desktop.png' })
    const data = await saveTrack(second, draft, 'combined', join(folder, 'recovered.webm'))
    checkTiming(data, elapsed, true)
    verifyTones(data, true, true)
    await connectRecorder(page, origin, key)
    await draft.getByRole('button', { name: 'Discard draft' }).waitFor()
    await startCapture(page, 'Stopped offline')
    await page.waitForTimeout(1700)
    await page.context().setOffline(true)
    await page.getByText('Stop & share').click()
    await page.getByText('Offline · retrying shortly').waitFor()
    const idList = await pendingIds(page)
    assert.equal(idList.length, 1)
    id = idList[0]
    await second.evaluate(() => {
      globalThis.fetch = async () => Response.json({ message: 'Temporary outage' }, { status: 503 })
    })
    await page.reload()
    await page.getByText('Temporary outage').waitFor()
    await pausedUpload(page).getByRole('button', { name: 'Save combined' }).waitFor()
  } finally {
    await second.close()
  }
  const third = await launch()
  try {
    const page = await third.firstWindow({ timeout: 10000 })
    page.setDefaultTimeout(10000)
    await page.getByLabel('Server URL').waitFor()
    const copy = pausedUpload(page)
    await copy.getByText('Upload paused. Connect to the same account to resume.').waitFor()
    await page.screenshot({ path: 'test-results/offline-uploads.png' })
    const trackList = ['combined', 'screen', 'camera', 'microphone', 'desktop'] as const
    const files = new Map<string, Buffer>()
    for (const kind of trackList) {
      const data = await saveTrack(third, copy, kind, join(folder, 'offline-' + kind + '.webm'))
      files.set(kind, data)
      if (kind === 'combined') verifyTones(data, true, true)
      if (kind !== 'combined') verifyFile(data, kind)
    }
    assert.deepEqual(await pendingIds(page), [id])
    await connectRecorder(page, origin, otherKey)
    await page.getByRole('button', { name: 'My videos' }).click()
    assert.equal(await page.locator('.local-recording, .pending-recording').count(), 0)
    await disconnect(page)
    assert.deepEqual(await pendingIds(page), [id])
    await connectRecorder(page, origin, key)
    await page.getByText('Video ready. Link copied!').waitFor({ timeout: 20000 })
    const headers = { Authorization: 'Bearer ' + key }
    const path = origin + '/api/videos/' + id
    const get = (url: string) => page.context().request.get(url, { headers })
    const video = videoSchema.parse(await (await get(path)).json())
    assert.equal(video.title, 'Stopped offline')
    assert.equal(video.size, files.get('combined')?.length)
    assert.equal(video.originalList?.length, 4)
    for (const source of video.originalList ?? []) {
      const saved = await get(path + '/originals/' + source.kind)
      assert.deepEqual(await saved.body(), files.get(source.kind))
    }
    assert.deepEqual(await pendingIds(page), [])
    await disconnect(page)
  } finally {
    await third.close()
  }
}
