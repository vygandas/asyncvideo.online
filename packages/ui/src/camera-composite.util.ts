import type { RefObject } from 'react'
import type { CameraLayout } from './camera-layout.interface'
import { cameraBounds } from './camera-layout.util'

const videoSource = (stream: MediaStream) => {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.srcObject = stream
  return video
}

const paintCamera = (
  context: CanvasRenderingContext2D,
  camera: HTMLVideoElement,
  layout: CameraLayout,
) => {
  const { width, height } = context.canvas
  const { left, top, diameter } = cameraBounds(width, height, layout)
  const side = Math.min(camera.videoWidth, camera.videoHeight)
  if (!side || camera.readyState < 2) return
  const radius = diameter / 2
  context.save()
  context.beginPath()
  context.arc(left + radius, top + radius, radius, 0, 2 * Math.PI)
  context.clip()
  context.drawImage(
    camera,
    (camera.videoWidth - side) / 2,
    (camera.videoHeight - side) / 2,
    side,
    side,
    left,
    top,
    diameter,
    diameter,
  )
  context.strokeStyle = '#fff'
  context.lineWidth = Math.max(2, diameter * 0.033)
  context.stroke()
  context.restore()
}

export const compositeCamera = async (
  screen: MediaStream,
  webcam: MediaStream,
  placement: RefObject<CameraLayout>,
  onFailure: () => void,
) => {
  const display = videoSource(screen)
  const camera = videoSource(webcam)
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { alpha: false })
  let clock: Worker | undefined
  let output: MediaStream | undefined
  let timeout: number | undefined
  const close = () => {
    window.clearTimeout(timeout)
    clock?.terminate()
    output?.getTracks().forEach((track) => track.stop())
    display.srcObject = null
    camera.srcObject = null
  }
  try {
    if (!context || !canvas.captureStream)
      throw Error('This browser cannot record a camera overlay. Choose Camera off.')
    const deadline = new Promise<never>((_, reject) => {
      timeout = window.setTimeout(
        () => reject(Error('Video did not start. Check your camera or choose Camera off.')),
        10000,
      )
    })
    const timer = new Worker(new URL('./capture-clock.worker.ts', import.meta.url), { type: 'module' })
    clock = timer
    const ready = new Promise<void>((resolve, reject) => {
      timer.onmessage = () => resolve()
      timer.onerror = () => reject(Error('Could not start the camera overlay. Choose Camera off.'))
    })
    await Promise.race([Promise.all([display.play(), camera.play(), ready]), deadline])
    window.clearTimeout(timeout)
    if (!webcam.active || !screen.active) throw Error('A video source disconnected. Please try again.')
    const scale = Math.min(1, 1920 / display.videoWidth, 1080 / display.videoHeight)
    canvas.width = 2 * Math.floor((display.videoWidth * scale) / 2)
    canvas.height = 2 * Math.floor((display.videoHeight * scale) / 2)
    const { width, height } = canvas
    const paint = () => {
      if (!display.videoWidth || !display.videoHeight) return
      const fit = Math.min(width / display.videoWidth, height / display.videoHeight)
      const w = display.videoWidth * fit
      const h = display.videoHeight * fit
      context.fillRect(0, 0, width, height)
      context.drawImage(display, (width - w) / 2, (height - h) / 2, w, h)
      if (webcam.active) paintCamera(context, camera, placement.current)
    }
    output = canvas.captureStream(30)
    paint()
    timer.onmessage = paint
    timer.onerror = onFailure
    return { track: output.getVideoTracks()[0], ratio: width / height, close }
  } catch (error) {
    close()
    throw error
  }
}
