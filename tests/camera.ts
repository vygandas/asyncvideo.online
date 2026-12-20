import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import type { ElectronApplication, Page } from 'playwright'

const prepareInputs = async (page: Page) =>
  page.evaluate(() => {
    const media = navigator.mediaDevices
    const getMedia = media.getUserMedia.bind(media)
    const [display, webcam] = ['#1424ec', '#ed1720'].map((color) => {
      const canvas = document.createElement('canvas')
      canvas.width = 640
      canvas.height = 360
      const context = canvas.getContext('2d')!
      const stream = canvas.captureStream(20)
      const timer = setInterval(() => {
        if (!stream.active) return clearInterval(timer)
        context.fillStyle = color
        context.fillRect(0, 0, 640, 360)
        context.fillStyle = 'white'
        context.fillText(String(performance.now()), 200, 40)
      }, 50)
      return stream
    })
    media.getDisplayMedia = async () => display
    let isDenied = true
    media.getUserMedia = async (constraints) => {
      if (!constraints?.video) return getMedia(constraints)
      if (isDenied) {
        isDenied = false
        throw new DOMException('Denied', 'NotAllowedError')
      }
      return webcam
    }
  })

const verifyOverlay = async (url: string) => {
  const part = await fetch(url.replace('/watch/', '/api/watch/') + '/part00000.ts')
  assert.equal(part.status, 200)
  const input = Buffer.from(await part.arrayBuffer())
  const audio = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-c:a', 'aac', '-i', 'pipe:0', '-map', '0:a:0', '-t', '1', '-f', 's16le', 'pipe:1'],
    { input },
  )
  assert.ok(audio.length > 44100, 'Expected decoded microphone samples')
  const frames = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      'pipe:0',
      '-vf',
      'fps=4,scale=320:180',
      '-t',
      '3',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      'pipe:1',
    ],
    { input, maxBuffer: 3_000_000 },
  )
  const stride = 320 * 180 * 3
  const last = frames.length / stride - 1
  assert.ok(last >= 4, 'Missing video frames')
  const red = (frame: number, x: number, y: number) => {
    const offset = stride * frame + (320 * y + x) * 3
    return frames[offset] - frames[offset + 2] > 130
  }
  assert.ok(red(0, 32, 148), 'Expected camera at bottom left')
  assert.ok(!red(0, 32, 115), 'Expected a smaller initial circle')
  assert.ok(!red(last, 32, 148), 'Old camera position must be clear')
  assert.ok(red(last, 272, 48), 'Moved camera missing from HLS')
  assert.ok(red(last, 272, 80), 'Resized camera missing from HLS')
  assert.ok(!red(last, 239, 15), 'Corner outside the circle must show the screen')
}

export const checkCamera = async (page: Page, origin: string, app?: ElectronApplication) => {
  const previous = app ? await app.evaluate(({ clipboard }) => clipboard.readText()) : ''
  await page.getByText('Video ready. Link copied!').waitFor({ state: 'hidden' })
  const mode = app ? 'desktop' : 'web'
  const open = page.getByRole('button', { name: app ? 'Recorder' : 'New recording', exact: true })
  await open.click()
  const select = page.getByLabel('Camera', { exact: true })
  assert.equal(await select.inputValue(), 'off')
  const bubble = page.getByRole('button', { name: 'Move camera circle' })
  await select.selectOption('default')
  await bubble.waitFor()
  await page.waitForFunction(
    () => document.querySelector<HTMLVideoElement>('.camera-feed')?.readyState === 4,
  )
  const track = await page.locator('.camera-feed').evaluateHandle((video: HTMLVideoElement) => {
    if (!(video.srcObject instanceof MediaStream)) throw Error('Missing camera')
    return video.srcObject.getVideoTracks()[0]
  })
  await page.screenshot({ path: 'test-results/camera-' + mode + '.png' })
  if (app) {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].hide())
    await page.waitForFunction(() => !document.querySelector('.camera-feed'))
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].show())
  }
  if (!app) await select.selectOption('off')
  assert.equal(await track.evaluate((device) => device.readyState), 'ended')
  await prepareInputs(page)
  await select.selectOption('default')
  await page.getByText(/Camera access was denied/).waitFor()
  assert.equal(await select.inputValue(), 'off')
  await select.selectOption('default')
  await bubble.waitFor()
  await page.getByLabel('Video title').fill('Camera capture')
  await page.getByText('Choose screen & record').click()
  if (app) await page.getByText('Synthetic screen').click()
  await page.getByText('Stop & share').waitFor()
  await page.waitForTimeout(800)
  const stage = await page.locator('.camera-stage').boundingBox()
  const box = await bubble.boundingBox()
  assert.ok(stage && box)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(stage.x + stage.width - 2, stage.y + 2, { steps: 5 })
  await page.mouse.up()
  await page.getByLabel('Camera size').press('End')
  await page.screenshot({ path: 'test-results/camera-live-' + mode + '.png' })
  if (app) await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].hide())
  await page.waitForTimeout(1100)
  if (app) await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].show())
  await page.getByText('Stop & share').click()
  await page.getByText('Video ready. Link copied!').waitFor()
  const url = app
    ? await app.evaluate(({ clipboard }) => clipboard.readText())
    : await page.evaluate(() => navigator.clipboard.readText())
  assert.ok(url.startsWith(origin + '/watch/'))
  assert.notEqual(url, previous)
  await verifyOverlay(url)
}
