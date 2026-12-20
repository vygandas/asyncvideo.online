import { useCamera } from './camera.hook'
import { compositeCamera } from './camera-composite.util'
import { listMicrophones } from './microphone.util'
import { type Source } from '@asyncvideo/api-client/source.interface'
import { desktop } from '@asyncvideo/api-client/desktop'
import { message } from '@asyncvideo/api-client'
import { useEffect, useRef, useState } from 'react'

export interface RecorderProps {
  isWhisperAvailable: boolean
  save: (blob: Blob, title: string, isTranscribing: boolean) => Promise<void>
  onBusy: (isActive: boolean) => void
}
export const useRecorder = ({ isWhisperAvailable, save, onBusy }: RecorderProps) => {
  const [title, setTitle] = useState('')
  const [mic, setMic] = useState(localStorage.getItem('microphone') || 'default')
  const [isClean, setClean] = useState(localStorage.getItem('clean') !== 'false')
  const [quality, setQuality] = useState(localStorage.getItem('quality') || '4')
  const [isTranscribing, setTranscribe] = useState(
    localStorage.getItem('speech') === 'true' && isWhisperAvailable,
  )
  const [deviceList, setDevices] = useState<MediaDeviceInfo[]>([])
  const [sourceList, setSources] = useState<Source[]>([])
  const [state, setState] = useState<'idle' | 'picking' | 'recording' | 'paused' | 'saving'>('idle')
  const camera = useCamera(state === 'idle' || sourceList.length > 0)
  const [display, setDisplay] = useState<MediaStream>()
  const [ratio, setRatio] = useState(16 / 9)
  const dispose = useRef<(() => void) | undefined>(undefined)
  const [unavailableList, setUnavailable] = useState<string[]>([])
  const [label, setLabel] = useState('')
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState('')
  const recorder = useRef<MediaRecorder | null>(null)
  const meter = useRef<HTMLDivElement>(null)
  const checking = useRef<MediaStream | null>(null)
  const audio = useRef<AudioContext | null>(null)
  const isActive = state === 'recording' || state === 'paused'
  const micConstraints = () => ({
    deviceId: mic === 'default' ? undefined : { exact: mic },
    noiseSuppression: isClean,
    autoGainControl: isClean,
    echoCancellation: isClean,
  })
  const stopTest = () => {
    checking.current?.getTracks().forEach((t) => t.stop())
    checking.current = null
    void audio.current?.close()
    audio.current = null
    if (meter.current) meter.current.style.width = '0%'
  }
  const checkMic = async () => {
    setError('')
    stopTest()
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: micConstraints() })
      if (!meter.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      checking.current = stream
      setDevices(await listMicrophones())
      const context = (audio.current = new AudioContext())
      const analyser = context.createAnalyser()
      context.createMediaStreamSource(stream).connect(analyser)
      const frequencyList = new Uint8Array(analyser.frequencyBinCount)
      const tick = () => {
        if (!meter.current || checking.current !== stream) return
        analyser.getByteFrequencyData(frequencyList)
        meter.current.style.width = Math.max(...frequencyList) / 2.55 + '%'
        requestAnimationFrame(tick)
      }
      tick()
      setTimeout(() => {
        if (checking.current === stream) stopTest()
      }, 6000)
    } catch {
      stopTest()
      setError('Allow microphone access or choose No microphone.')
    }
  }
  const notifyDesktop = (next: 'idle' | 'recording' | 'paused') => {
    void desktop
      ?.recording(next)
      .then(setUnavailable)
      .catch(() => setUnavailable(['pause', 'stop']))
  }
  const pause = () => {
    const current = recorder.current
    if (current?.state === 'recording') {
      current.pause()
      notifyDesktop('paused')
      setState('paused')
      return
    }
    if (current?.state === 'paused') {
      current.resume()
      notifyDesktop('recording')
      setState('recording')
    }
  }
  const stop = () => {
    const current = recorder.current
    if (current && current.state !== 'inactive') current.stop()
  }

  useEffect(() => {
    void listMicrophones()
      .then(setDevices)
      .catch(() => setError('Microphones unavailable. Select No microphone to record silently.'))
    const remove = desktop?.onShortcut((command) => {
      if (command === 'pause') pause()
      if (command === 'stop') stop()
    })
    return () => {
      remove?.()
      dispose.current?.()
      stopTest()
    }
  }, [])
  useEffect(() => {
    if (!isActive) return
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', guard)
    const timer = setInterval(() => {
      if (recorder.current?.state === 'recording') setSeconds((v) => v + 1)
    }, 1000)
    return () => {
      clearInterval(timer)
      window.removeEventListener('beforeunload', guard)
    }
  }, [isActive])
  const start = async (source?: Source) => {
    setError('')
    stopTest()
    onBusy(true)
    setState('picking')
    const trackList: MediaStreamTrack[] = []
    let composite: Awaited<ReturnType<typeof compositeCamera>> | undefined
    const cleanup = () => {
      composite?.close()
      trackList.forEach((track) => track.stop())
      dispose.current = undefined
    }
    try {
      if (desktop && !source) {
        const choiceList = await desktop.sources()
        if (!choiceList.length) throw Error('No sources available. Check screen recording permissions.')
        onBusy(false)
        setSources(choiceList)
        return
      }
      if (source) desktop?.choose(source.id)
      setSources([])
      const screen = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: false,
      })
      dispose.current = cleanup
      const screenTrack = screen.getVideoTracks()[0]
      trackList.push(screenTrack)
      if (mic !== 'off') {
        const speech = await navigator.mediaDevices.getUserMedia({ audio: micConstraints() })
        trackList.push(...speech.getAudioTracks())
      }
      if (camera.stream) {
        composite = await compositeCamera(screen, camera.stream, camera.placement, () => {
          setError('The camera overlay stopped working. Recording has ended.')
          stop()
        })
        setDisplay(screen)
        setRatio(composite.ratio)
      }
      if (screenTrack.readyState === 'ended') throw Error('Screen sharing ended')
      const capture = new MediaStream([composite?.track ?? screenTrack, ...trackList.slice(1)])
      const mimeType = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find((v) =>
        MediaRecorder.isTypeSupported(v),
      )
      const current = (recorder.current = new MediaRecorder(capture, {
        mimeType,
        videoBitsPerSecond: Number(quality) * 1e6,
      }))
      const chunkList: Blob[] = []
      current.ondataavailable = (event) => {
        if (event.data.size) chunkList.push(event.data)
      }
      current.onstop = async () => {
        setState('saving')
        cleanup()
        camera.clear()
        setDisplay(undefined)
        try {
          const name = title.trim() || 'Recording · ' + new Date().toLocaleString()
          await save(
            new Blob(chunkList, { type: current.mimeType }),
            name,
            mic !== 'off' && isTranscribing,
          )
          setTitle('')
        } catch (e) {
          setError(message(e))
        } finally {
          notifyDesktop('idle')
          onBusy(false)
          setState('idle')
        }
      }
      screenTrack.onended = stop
      current.start(1000)
      setLabel(source?.name || screenTrack.label || 'Shared screen')
      setSeconds(0)
      notifyDesktop('recording')
      setState('recording')
    } catch (e) {
      cleanup()
      camera.clear()
      setDisplay(undefined)
      onBusy(false)
      setError(message(e))
      setState('idle')
    }
  }
  return {
    camera,
    display,
    ratio,
    title,
    setTitle,
    mic,
    setMic,
    isClean,
    setClean,
    quality,
    setQuality,
    isTranscribing,
    setTranscribe,
    deviceList,
    sourceList,
    setSources,
    state,
    setState,
    label,
    unavailableList,
    seconds,
    error,
    meter,
    isActive,
    stopTest,
    checkMic,
    pause,
    stop,
    start,
  }
}
