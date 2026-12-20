import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import type { Page, Request } from 'playwright'
import { installInputs } from './source-recording'
import { verifyFile, verifyTones } from './source-media'

export const checkTiming = (input: Buffer, elapsed: number, isCombined: boolean) => {
  const result = spawnSync(
    'ffmpeg',
    ['-v', 'error', '-xerror', '-i', 'pipe:0', '-map', '0', '-f', 'framecrc', 'pipe:1'],
    { input },
  )
  assert.ifError(result.error)
  assert.equal(result.status, 0, result.stderr.toString())
  assert.doesNotMatch(
    result.stderr.toString(),
    /File ended prematurely|Error while decoding|Invalid data/,
  )
  const periodList: number[] = []
  const endList: number[] = []
  for (const packet of result.stdout.toString().split('\n')) {
    const baseList = packet.match(/^#tb (\d+): (\d+)\/(\d+)/)
    if (baseList) periodList[Number(baseList[1])] = Number(baseList[2]) / Number(baseList[3])
    if (!/^\d+,/.test(packet)) continue
    const [stream, , time] = packet.split(',').map(Number)
    endList[stream] = time * periodList[stream]
  }
  assert.equal(endList.length, isCombined ? 2 : 1)
  for (const end of endList) {
    assert.ok(end >= elapsed - 1.4 && end <= elapsed + 0.4, 'Recovered ' + end + ' of ' + elapsed)
  }
  if (isCombined) assert.ok(Math.abs(endList[0] - endList[1]) < 0.25)
}

export const startCapture = async (recorder: Page, title: string) => {
  await recorder.getByLabel('Video title').fill(title)
  await recorder.getByLabel('Keep separate sources').check()
  await recorder.getByLabel('Desktop audio', { exact: true }).check()
  await recorder.getByLabel('Microphone', { exact: true }).selectOption('default')
  await installInputs(recorder)
  await recorder.getByLabel('Camera', { exact: true }).selectOption('default')
  await recorder.getByRole('button', { name: 'Move camera circle' }).waitFor()
  await recorder.getByText('Choose screen & record').click()
  if (await recorder.evaluate(() => !!window.recorder))
    await recorder.locator('.source-choice-button').first().click()
  const pause = recorder.getByRole('button', { name: 'Pause', exact: true })
  await pause.waitFor()
  return pause
}

export const recordBeforeCrash = async (recorder: Page, peer?: Page) => {
  const pause = await startCapture(recorder, 'Recovery check')
  const start = performance.now()
  await recorder.waitForTimeout(1400)
  await pause.click()
  const paused = performance.now()
  if (peer) {
    await peer.reload()
    await peer.getByRole('button', { name: 'New recording' }).waitFor()
  }
  await recorder.waitForTimeout(1100)
  if (peer) assert.equal(await peer.locator('.local-recording').count(), 0)
  await recorder.bringToFront()
  await recorder.getByRole('button', { name: 'Resume', exact: true }).click()
  const resumed = performance.now()
  await recorder.waitForTimeout(2400)
  return (paused - start + performance.now() - resumed) / 1000
}

const checkFullStorage = async (source: Page, track: (request: Request) => void) => {
  const origin = new URL(source.url()).origin
  const browser = source.context().browser()
  assert.ok(browser)
  const storageState = await source.context().storageState()
  const context = await browser.newContext({ storageState, permissions: ['camera', 'microphone'] })
  context.on('request', track)
  try {
    const page = await context.newPage()
    const storage = await context.newCDPSession(page)
    await page.goto(source.url())
    await page.getByRole('button', { name: 'New recording' }).click()
    const { usage } = await storage.send('Storage.getUsageAndQuota', { origin })
    await storage.send('Storage.overrideQuotaForOrigin', { origin, quotaSize: usage + 1_200_000 })
    await startCapture(page, 'Storage pressure')
    await page
      .getByRole('alert')
      .filter({ hasText: 'Recording stopped because local storage failed' })
      .waitFor()
    await storage.send('Storage.overrideQuotaForOrigin', { origin })
    await page.reload()
    const draft = page.locator('.local-recording').filter({ hasText: 'Storage pressure' })
    await draft.getByRole('button', { name: 'Save combined' }).waitFor()
  } finally {
    await context.close()
  }
}

export const checkRecovery = async (page: Page) => {
  const context = page.context()
  let uploads = 0
  const track = (request: Request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/videos')) uploads++
  }
  context.on('request', track)
  const recorder = await context.newPage()
  const errorList: string[] = []
  recorder.on('pageerror', (error) => errorList.push(error.message))
  recorder.on('console', (entry) => {
    if (['error', 'warning'].includes(entry.type())) errorList.push(entry.text())
  })
  await recorder.goto(page.url())
  await recorder.getByRole('button', { name: 'New recording' }).click()
  const elapsed = await recordBeforeCrash(recorder, page)
  await recorder.close()
  await page.reload()
  const draft = page.locator('.local-recording').filter({ hasText: 'Recovery check' })
  await draft.waitFor()
  await page.screenshot({ path: 'test-results/recovered.png' })
  const trackList = ['combined', 'screen', 'camera', 'microphone', 'desktop'] as const
  for (const kind of trackList) {
    const save = page.waitForEvent('download')
    await draft.getByRole('button', { name: 'Save ' + kind }).click()
    const data = await readFile(await (await save).path())
    checkTiming(data, elapsed, kind === 'combined')
    if (kind === 'combined') verifyTones(data, true, true)
    if (kind !== 'combined') verifyFile(data, kind)
  }
  page.once('dialog', (dialog) => dialog.accept())
  await draft.getByRole('button', { name: 'Discard draft' }).click()
  await draft.waitFor({ state: 'hidden' })
  await page.reload()
  await page.getByRole('button', { name: 'New recording' }).waitFor()
  assert.equal(await draft.count(), 0)
  await checkFullStorage(page, track)
  context.off('request', track)
  assert.equal(uploads, 0)
  assert.deepEqual(errorList, [])
}
