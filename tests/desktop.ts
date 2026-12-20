import { checkSeparateSources } from './source-recording'
import { checkDesktopRecovery, connectRecorder } from './desktop-recovery'
import { checkCamera } from './camera'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { _electron as electron } from 'playwright'

export const desktopCheck = async (origin: string, key: string, folder: string, otherKey: string) => {
  const launch = (profile: string, isSessionOnly = false) =>
    electron.launch({
      executablePath: resolve('apps/desktop/dist/linux-unpacked/asyncvideo'),
      args: [
        '--user-data-dir=' + folder + '/' + profile,
        ...(isSessionOnly ? ['--password-store=basic'] : []),
        '--ozone-platform=x11',
        '--disable-gpu',
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream',
      ],
      timeout: 15000,
    })
  const app = await launch('profile')
  try {
    await mkdir('test-results', { recursive: true })
    const page = await app.firstWindow({ timeout: 10000 })
    const errorList: string[] = []
    page.setDefaultTimeout(10000)
    page.on('pageerror', (e) => errorList.push(e.message))
    page.on('console', (e) => {
      if (['warning', 'error'].includes(e.type())) errorList.push(e.text().slice(0, 200))
    })
    await connectRecorder(page, origin, key)
    await page.screenshot({ path: 'test-results/desktop.png' })
    await page.getByRole('button', { name: 'My videos' }).click()
    await page.getByText('QA video', { exact: true }).waitFor()
    await app.evaluate(({ desktopCapturer, nativeImage }) => {
      desktopCapturer.getSources = async () => [
        {
          id: 'screen:0:0',
          name: 'Synthetic screen',
          thumbnail: nativeImage.createEmpty(),
          display_id: '0',
          appIcon: nativeImage.createEmpty(),
        },
      ]
    })
    await page.evaluate(() => {
      navigator.mediaDevices.getDisplayMedia = async () => {
        const canvas = document.createElement('canvas')
        canvas.width = 640
        canvas.height = 360
        const ctx = canvas.getContext('2d')!
        setInterval(() => {
          ctx.fillStyle = '#fe6250'
          ctx.fillRect(0, 0, 640, 360)
          ctx.fillStyle = 'black'
          ctx.fillText(String(performance.now()), 80, 80)
        }, 50)
        return canvas.captureStream(20)
      }
    })
    await page.getByRole('button', { name: 'Recorder' }).click()
    await page.getByLabel('Video title').fill('Desktop upload')
    await page.getByText('Choose screen & record').click()
    await page.getByText('Synthetic screen').click()
    await page.getByText('Stop & share').waitFor()
    await page.waitForTimeout(1400)
    await page.getByText('Stop & share').click()
    await page.getByText('Video ready. Link copied!').waitFor()
    assert.match(await app.evaluate(({ clipboard }) => clipboard.readText()), /\/watch\/[a-f0-9-]+$/)
    await checkCamera(page, origin, app)
    await checkSeparateSources(page, origin, { app, key, folder })
    assert.deepEqual(errorList, [])
  } finally {
    await app.close()
  }
  await checkDesktopRecovery(() => launch('recovery', true), origin, key, folder, otherKey)
}
