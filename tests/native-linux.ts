import { checkNativeScreen } from './native-screen.ts'
import { videoSchema } from '@asyncvideo/contracts/video.model'
import { verifyTones } from './source-media.ts'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { _electron as electron } from 'playwright'
export const nativeCapture = async (origin: string, key: string, folder: string) => {
  if (!process.env.XAUTHORITY?.includes('xvfb-run.')) throw Error('Use an isolated Xvfb display')
  const app = await electron.launch({
    executablePath: resolve(process.env.LINUX_RECORDER || 'apps/desktop/dist/linux-unpacked/asyncvideo'),
    args: [
      '--user-data-dir=' + folder + '/native',
      '--ozone-platform=x11',
      '--password-store=basic',
      '--disable-gpu',
    ],
    timeout: 15000,
  })
  try {
    await mkdir('test-results', { recursive: true })
    const page = await app.firstWindow()
    page.setDefaultTimeout(15000)
    const errorList: string[] = []
    page.on('pageerror', (error) => errorList.push(error.message))
    page.on('console', (entry) => {
      if (['warning', 'error'].includes(entry.type())) errorList.push(entry.text())
    })
    await page.getByLabel('Server URL').fill(origin)
    await page.getByLabel('API key', { exact: true }).fill(key)
    await page.getByRole('button', { name: 'Connect' }).click()
    await page.getByText('Choose screen & record').waitFor()
    await page.screenshot({ path: 'test-results/native-settings.png' })
    await page.getByLabel('Microphone', { exact: true }).selectOption('off')
    await page.getByLabel('Video title').fill('X11 capture')
    await page.getByText('Choose screen & record').click()
    await page.waitForFunction(
      () => document.querySelector('.source-choice-button,[role=alert]') !== null,
    )
    assert.deepEqual(await page.getByRole('alert').allTextContents(), [])
    await page.locator('.source-choice-button').first().click()
    await page.getByText('Stop & share').waitFor()
    await page.waitForTimeout(1400)
    await page.screenshot({ path: 'test-results/native-linux.png' })
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close())
    execFileSync('xdotool', ['key', 'ctrl+shift+p'])
    await page.getByText('Resume', { exact: true }).waitFor()
    execFileSync('xdotool', ['key', 'ctrl+shift+space'])
    await page.waitForFunction(() => document.visibilityState === 'visible')
    await page.getByText('Resume', { exact: true }).click()
    await page.waitForTimeout(1000)
    execFileSync('xdotool', ['key', 'ctrl+shift+p'])
    await page.getByText('Resume', { exact: true }).waitFor()
    execFileSync('xdotool', ['key', 'ctrl+shift+s'])
    await page.getByRole('alert').filter({ hasText: 'Share only' }).waitFor()
    assert.ok(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible()))
    await page.getByRole('button', { name: /^Share [0-9:]+$/ }).click()
    await page.getByText('Video ready. Link copied!').waitFor()
    const url = await app.evaluate(({ clipboard }) => clipboard.readText())
    assert.ok(url.startsWith(origin + '/watch/'))
    const stream = await fetch(url.replace('/watch/', '/api/watch/') + '/index.m3u8')
    assert.equal(stream.status, 200)
    assert.match(await stream.text(), /#EXT-X-ENDLIST/)
    if (process.env.RUN_AUDIO) {
      assert.equal(process.env.PULSE_SERVER, 'unix:' + process.env.XDG_RUNTIME_DIR + '/pulse/native')
      assert.equal(process.env.RUN_AUDIO, 'asyncvideo_test')
      const ready = page.getByText('Video ready. Link copied!')
      await ready.waitFor({ state: 'hidden' })
      await page.getByRole('button', { name: 'Recorder', exact: true }).click()
      await page.getByLabel('Video title').fill('System sound')
      await page.getByLabel('Microphone', { exact: true }).selectOption('off')
      await page.getByLabel('Desktop audio', { exact: true }).check()
      await page.getByLabel('Keep separate sources').check()
      await page.getByText('Choose screen & record').click()
      await page.locator('.source-choice-button').first().click()
      await page.getByText('Stop & share').waitFor()
      await page.waitForTimeout(2100)
      await page.getByText('Stop & share').click()
      await ready.waitFor()
      const headers = { Authorization: 'Bearer ' + key }
      const videos = origin + '/api/videos'
      const videoList = videoSchema.array().parse(await (await fetch(videos, { headers })).json())
      const video = videoList.find((item) => item.title === 'System sound')
      assert.ok(video)
      assert.deepEqual(
        video.originalList?.map((file) => file.kind),
        ['screen', 'desktop'],
      )
      const audio = await fetch(videos + '/' + video.id + '/originals/desktop', { headers })
      const shared = await fetch(origin + '/api/watch/' + video.token + '/part00000.ts')
      verifyTones(Buffer.from(await audio.arrayBuffer()), false, true)
      verifyTones(Buffer.from(await shared.arrayBuffer()), false, true)
    }
    await checkNativeScreen(app, page, origin, key)
    assert.deepEqual(errorList, [])
  } finally {
    await app.close()
  }
}
