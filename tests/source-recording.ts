import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import type { Page, ElectronApplication } from 'playwright'
import { videoSchema } from '@asyncvideo/contracts/video.model'
import { verifyFile, verifyTones } from './source-media.ts'

interface Device {
  app: ElectronApplication
  key: string
  folder: string
}
export const installInputs = async (page: Page) =>
  page.evaluate(async () => {
    const context = new AudioContext()
    await context.resume()
    const [microphone, desktop] = [440, 880].map((frequency) => {
      const tone = context.createOscillator()
      tone.frequency.value = frequency
      const gain = context.createGain()
      gain.gain.value = 0.25
      const output = context.createMediaStreamDestination()
      tone.connect(gain).connect(output)
      tone.start()
      return output.stream
    })
    const [screen, camera] = ['#1122ee', '#ee2211'].map((color) => {
      const canvas = document.createElement('canvas')
      canvas.width = 640
      canvas.height = 360
      const ctx = canvas.getContext('2d')!
      const stream = canvas.captureStream(24)
      const timer = setInterval(() => {
        if (!stream.active) return clearInterval(timer)
        ctx.fillStyle = color
        ctx.fillRect(0, 0, 640, 360)
        ctx.fillStyle = 'white'
        ctx.fillText(String(performance.now()), 200, 40)
      }, 40)
      return stream
    })
    navigator.mediaDevices.getDisplayMedia = async (options) => {
      if (!options?.audio) throw Error('Missing audio request')
      if (!('selfBrowserSurface' in options) || options.selfBrowserSurface !== 'exclude')
        throw Error('Missing recorder tab exclusion')
      if (!window.recorder) {
        const track = screen.getVideoTracks()[0]
        const settings = track.getSettings()
        track.getSettings = () => ({ ...settings, displaySurface: 'monitor' })
      }
      screen.addTrack(desktop.getAudioTracks()[0])
      return screen
    }
    navigator.mediaDevices.getUserMedia = async (options) => (options?.video ? camera : microphone)
  })

export const checkSeparateSources = async (page: Page, origin: string, device?: Device) => {
  const mode = device ? 'desktop' : 'browser'
  const ready = page.getByText('Video ready. Link copied!')
  await ready.waitFor({ state: 'hidden' })
  const open = page.getByRole('button', { name: device ? 'Recorder' : 'New recording', exact: true })
  await open.click()
  const sources = page.getByLabel('Keep separate sources')
  const audio = page.getByLabel('Desktop audio', { exact: true })
  assert.equal(await sources.isChecked(), false)
  assert.equal(await audio.isChecked(), false)
  await sources.check()
  await audio.check()
  await page.getByLabel('Video title').fill('Studio test')
  await installInputs(page)
  await page.getByLabel('Camera', { exact: true }).selectOption('default')
  await page.getByRole('button', { name: 'Move camera circle' }).waitFor()
  await page.screenshot({ path: 'test-results/tracks-' + mode + '.png' })
  await page.getByText('Choose screen & record').click()
  if (device) await page.getByText('Synthetic screen').click()
  if (!device) await page.getByText(/Switch away or minimize/).waitFor()
  await page.getByRole('button', { name: 'Pause', exact: true }).waitFor()
  await page.waitForTimeout(1000)
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.waitForTimeout(350)
  await page.getByRole('button', { name: 'Resume', exact: true }).click()
  await page.waitForTimeout(1100)
  if (!device) await page.context().setOffline(true)
  await page.getByText('Stop & share').click()
  if (!device) {
    await page.getByText(/Offline/).waitFor()
    await page.context().setOffline(false)
    await page.reload()
  }
  await ready.waitFor({ timeout: 20000 })
  const headers = device ? { Authorization: 'Bearer ' + device.key } : undefined
  const get = async (path: string) => page.context().request.get(origin + '/api/' + path, { headers })
  const videoList = videoSchema.array().parse(await (await get('videos')).json())
  assert.deepEqual(videoList.find((item) => item.title === 'Camera capture')?.originalList, [])
  const video = videoList.find((item) => item.title === 'Studio test')
  assert.ok(video)
  assert.deepEqual(
    video.originalList?.map((file) => file.kind),
    ['screen', 'camera', 'microphone', 'desktop'],
  )
  const watch = origin + '/api/watch/' + video.token
  assert.equal((await fetch(watch + '/screen.webm')).status, 404)
  const metadata = await (await fetch(watch)).json()
  assert.equal('originalList' in metadata, false)
  verifyTones(Buffer.from(await (await fetch(watch + '/part00000.ts')).arrayBuffer()), true, true)
  await page
    .getByRole('article')
    .filter({ hasText: 'Studio test' })
    .getByRole('button', { name: 'Manage video' })
    .click()
  await page.getByRole('heading', { name: 'Original files' }).waitFor()
  await page.screenshot({ path: 'test-results/source-files-' + mode + '.png' })
  for (const file of video.originalList ?? []) {
    assert.equal(file.received, file.size)
    const path: string = 'videos/' + video.id + '/originals/' + file.kind
    assert.equal((await fetch(origin + '/api/' + path)).status, 401)
    const response = await get(path)
    assert.equal(response.status(), 200)
    const data = await response.body()
    assert.equal(data.length, file.size)
    verifyFile(data, file.kind)
    if (file.kind !== 'screen') continue
    const button = page.getByRole('button', { name: 'Download Screen' })
    if (device) {
      const target = join(device.folder, 'screen.webm')
      await device.app.evaluate(({ dialog }, filePath) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath })
      }, target)
      await button.click()
      for (let i = 0; i < 80; i++) {
        const saved = await readFile(target).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== 'ENOENT') throw error
        })
        if (saved) break
        await delay(50)
      }
      assert.deepEqual(await readFile(target), data)
    }
    if (!device) {
      const download = page.waitForEvent('download')
      await button.click()
      assert.deepEqual(await readFile(await (await download).path()), data)
    }
  }
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await open.click()
  assert.ok(await sources.isChecked())
  assert.equal(await audio.isChecked(), false)
  await sources.uncheck()
}
