import { useEffect, useRef, useState } from 'react'
import { desktop } from '@asyncvideo/api-client/desktop'
import { constrainLayout, defaultLayout } from './camera-layout.util'
import type { CameraLayout } from './camera-layout.interface'

const listCameras = async () =>
  (await navigator.mediaDevices.enumerateDevices()).filter(
    (device) => device.kind === 'videoinput' && device.deviceId && device.deviceId !== 'default',
  )
const release = (stream?: MediaStream) => stream?.getTracks().forEach((track) => track.stop())

export const useCamera = (isIdle: boolean) => {
  const [device, setDevice] = useState('off')
  const [cameraList, setCameraList] = useState<MediaDeviceInfo[]>([])
  const [stream, setStream] = useState<MediaStream>()
  const [isOpening, setOpening] = useState(false)
  const [error, setError] = useState('')
  const [layout, setLayout] = useState(defaultLayout)
  const placement = useRef(layout)
  const request = useRef(0)
  const active = useRef<MediaStream | undefined>(undefined)
  const update = (next: CameraLayout) => {
    placement.current = constrainLayout(next)
    setLayout(placement.current)
  }
  const cancel = () => {
    request.current++
    release(active.current)
    active.current = undefined
  }
  const clear = () => {
    cancel()
    setOpening(false)
    setStream(undefined)
    setDevice('off')
    setError('')
  }

  const refresh = () =>
    listCameras()
      .then(setCameraList)
      .catch(() => setCameraList([]))
  const select = async (id: string) => {
    clear()
    if (id === 'off') return
    const version = request.current
    setDevice(id)
    setOpening(true)
    try {
      const feed = await navigator.mediaDevices.getUserMedia({
        video: {
          deviceId: id === 'default' ? undefined : { exact: id },
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: false,
      })
      if (request.current !== version) return release(feed)
      const track = feed.getVideoTracks()[0]
      active.current = feed
      if (!track || track.readyState !== 'live') throw Error('Camera unavailable')
      track.onended = () => {
        if (request.current !== version) return
        clear()
        setError('Camera disconnected. The camera circle is off.')
      }
      setStream(feed)
      void refresh()
    } catch (reason) {
      if (request.current !== version) return
      clear()
      setError(
        reason instanceof DOMException && reason.name === 'NotAllowedError'
          ? 'Camera access was denied. Allow camera access or record with Camera off.'
          : 'Could not open the camera. Check the device or record with Camera off.',
      )
    } finally {
      if (request.current === version) setOpening(false)
    }
  }
  useEffect(() => {
    void refresh()
    navigator.mediaDevices?.addEventListener('devicechange', refresh)
    return () => {
      navigator.mediaDevices?.removeEventListener('devicechange', refresh)
      cancel()
    }
  }, [])
  useEffect(() => {
    if (!isIdle) return
    return desktop?.onShortcut((command) => {
      if (command === 'hide') clear()
    })
  }, [isIdle])
  return { device, cameraList, stream, isOpening, error, layout, placement, update, select, clear }
}
