import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { ElectronApplication, Page } from 'playwright'
import { checkTiming, recordBeforeCrash } from './recovery'
import { verifyTones } from './source-media'

export const connectRecorder = async (page: Page, origin: string, key: string) => {
  await page.getByLabel('Server URL').fill(origin)
  await page.getByLabel('API key', { exact: true }).fill(key)
  await page.getByRole('button', { name: 'Connect' }).click()
  await page.getByText('Choose screen & record').waitFor()
}

export const checkDesktopRecovery = async (
  launch: () => Promise<ElectronApplication>,
  origin: string,
  key: string,
  folder: string,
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
  try {
    const page = await second.firstWindow({ timeout: 10000 })
    page.setDefaultTimeout(10000)
    await page.getByLabel('Server URL').waitFor()
    const draft = page.locator('.local-recording').filter({ hasText: 'Recovery check' })
    await draft.waitFor()
    assert.equal(await draft.locator('.local-save-button').count(), 5)
    assert.equal(await draft.getByRole('button', { name: 'Discard draft' }).count(), 0)
    await page.screenshot({ path: 'test-results/recovered-desktop.png' })
    const target = join(folder, 'recovered.webm')
    const saved = second.evaluate(
      ({ session }, file) =>
        new Promise<string>((resolve, reject) => {
          const timer = setTimeout(() => reject(Error('Draft export timed out')), 10000)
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
    await draft.getByRole('button', { name: 'Save combined' }).click()
    assert.equal(await saved, 'completed')
    const data = await readFile(target)
    checkTiming(data, elapsed, true)
    verifyTones(data, true, true)
    await connectRecorder(page, origin, key)
    await draft.getByRole('button', { name: 'Discard draft' }).waitFor()
    await page.getByRole('button', { name: 'Disconnect' }).click()
    await page.getByLabel('Server URL').waitFor()
    assert.equal(await draft.count(), 0)
  } finally {
    await second.close()
  }
}
