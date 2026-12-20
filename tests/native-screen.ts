import { videoSchema } from '@asyncvideo/contracts/video.model'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import type { ElectronApplication, Page } from 'playwright'

const verifyFrames = (input: Buffer, isShared: boolean) => {
  const pixels = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      'pipe:0',
      '-vf',
      'scale=64:45',
      '-enc_time_base',
      '1:1000000',
      '-fps_mode',
      'passthrough',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      'pipe:1',
    ],
    { input, maxBuffer: 24 * 1024 * 1024 },
  )
  const stride = 64 * 45 * 3
  const frames = pixels.length / stride
  assert.ok(frames >= 2)
  for (let frame = 0; frame < frames; frame++) {
    let bright = 0,
      blue = 0,
      red = 0
    for (let index = frame * stride; index < (frame + 1) * stride; index += 3) {
      if (pixels[index + 1] > 170) bright++
      if (pixels[index + 2] > 175) blue++
      if (pixels[index] > 180 && pixels[index + 2] < 110) red++
    }
    assert.ok(
      bright < 40 && blue > 2620,
      'Recorder visible in frame ' + frame + ' bright ' + bright + ' blue ' + blue,
    )
    assert.ok(isShared ? red > 70 : red === 0, 'Unexpected camera in frame ' + frame + ' red ' + red)
  }
}

export const checkNativeScreen = async (
  app: ElectronApplication,
  page: Page,
  origin: string,
  key: string,
) => {
  const ready = page.getByText('Video ready. Link copied!')
  await ready.waitFor({ state: 'hidden' })
  const recorder = await app.browserWindow(page)
  const background = await app.evaluateHandle(({ BrowserWindow }) => {
    const backdrop = new BrowserWindow({
      x: 0,
      y: 0,
      width: 1280,
      height: 900,
      show: false,
      frame: false,
      focusable: false,
      backgroundColor: '#1122ee',
    })
    backdrop.showInactive()
    return backdrop
  })
  try {
    await recorder.evaluate((win) => win.moveTop())
    await page.getByRole('button', { name: 'Recorder', exact: true }).click()
    await page.getByLabel('Video title').fill('Hidden screen')
    await page.getByLabel('Microphone', { exact: true }).selectOption('off')
    await page.getByLabel('Keep separate sources').check()
    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const canvas = document.createElement('canvas')
        canvas.width = 640
        canvas.height = 480
        const camera = canvas.captureStream(20)
        const context = canvas.getContext('2d')!
        const clock = setInterval(() => {
          if (!camera.active) return clearInterval(clock)
          context.fillStyle = '#ee2211'
          context.fillRect(0, 0, 640, 480)
        }, 50)
        return camera
      }
    })
    await page.getByLabel('Camera', { exact: true }).selectOption('default')
    await page.getByRole('button', { name: 'Move camera circle' }).waitFor()
    const ownId = await recorder.evaluate((win) => win.getMediaSourceId())
    const choiceList = await page.evaluate(() => window.recorder!.sources())
    assert.ok(!choiceList.some((source) => source.id === ownId))
    const index = choiceList.findIndex((source) => source.id.startsWith('screen:'))
    assert.ok(index >= 0)
    await page.getByText('Choose screen & record').click()
    await page.locator('.source-choice-button').nth(index).click()
    await page.getByText('Stop & share').waitFor()
    const isLong = !!process.env.LONG_CAPTURE
    await page.waitForTimeout(isLong ? 19000 : 1000)
    assert.equal(await recorder.evaluate((win) => win.isVisible()), false)
    execFileSync('xdotool', ['key', 'ctrl+shift+space'])
    const resume = page.getByRole('button', { name: 'Resume' })
    await resume.waitFor()
    await page.getByRole('alert').filter({ hasText: 'paused all inputs' }).waitFor()
    const pausedAt = await page.locator('.clock').innerText()
    await page.getByText('Stop & share').click()
    await page
      .getByRole('alert')
      .filter({ hasText: 'Share only ' + pausedAt })
      .waitFor()
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    await page.waitForTimeout(500)
    assert.equal(await page.locator('.clock').innerText(), pausedAt)
    await page.screenshot({ path: 'test-results/native-paused.png' })
    assert.equal(await recorder.evaluate((win) => win.isVisible()), true)
    await resume.click()
    await page.getByRole('button', { name: 'Pause', exact: true }).waitFor()
    await page.waitForTimeout(isLong ? 46000 : 1200)
    assert.equal(await recorder.evaluate((win) => win.isVisible()), false)
    execFileSync('xdotool', ['key', 'ctrl+shift+s'])
    await ready.waitFor({ timeout: isLong ? 60000 : 15000 })
    assert.equal(await recorder.evaluate((win) => win.isVisible()), true)
    const headers = { Authorization: 'Bearer ' + key }
    const videos = origin + '/api/videos'
    const videoList = videoSchema.array().parse(await (await fetch(videos, { headers })).json())
    const video = videoList.find((item) => item.title === 'Hidden screen')
    assert.ok(video)
    if (isLong)
      assert.ok(
        video.duration >= 63 && video.duration < 68,
        'Expected 65 seconds, received ' + video.duration,
      )
    const screen = await fetch(videos + '/' + video.id + '/originals/screen', { headers })
    const watch = origin + '/api/watch/' + video.token + '/'
    const playlist = await (await fetch(watch + 'index.m3u8')).text()
    const partList = playlist.split('\n').filter((name) => name.endsWith('.ts'))
    const segmentList = await Promise.all(
      partList.map(async (name) => Buffer.from(await (await fetch(watch + name)).arrayBuffer())),
    )
    verifyFrames(Buffer.from(await screen.arrayBuffer()), false)
    verifyFrames(Buffer.concat(segmentList), true)
  } finally {
    await background.evaluate((win) => win.destroy())
  }
}
