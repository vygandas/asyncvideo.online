import type { CaptureReport } from './capture-report.interface'
import { recordSession, type CaptureBytes } from './record-session.util'
import { mixAudio } from './mix-audio.util'
import type { RecordedSource } from './recorded-source.interface'
import { useCamera } from './camera.hook'
import { compositeCamera } from './camera-composite.util'
import { listMicrophones } from './microphone.util'
import { type Source } from '@asyncvideo/api-client/source.interface'
import { desktop } from '@asyncvideo/api-client/desktop'
import { message } from '@asyncvideo/api-client'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

interface CaptureOptions extends DisplayMediaStreamOptions {
  systemAudio: 'include' | 'exclude'
  selfBrowserSurface: 'exclude'
  surfaceSwitching: 'exclude'
}

export interface RecorderProps {
  isWhisperAvailable: boolean
  scope: string
  draftScope: string
  notify: (text: string) => void
  save: (
    blob: Blob,
    title: string,
    isTranscribing: boolean,
    originalList: RecordedSource[],
    report: CaptureReport,
  ) => Promise<void>
  onBusy: (isActive: boolean) => void
}
export const useRecorder = ({
  isWhisperAvailable,
  save,
  onBusy,
  scope,
  draftScope,
  notify,
}: RecorderProps) => {
  const setting = 'originals:' + scope
  const [isSavingSources, setSavingSources] = useState(localStorage.getItem(setting) === 'true')
  const [isDesktopAudio, setDesktopAudio] = useState(false)
  const keepSources = (isEnabled: boolean) => {
    setSavingSources(isEnabled)
    localStorage.setItem(setting, String(isEnabled))
  }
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
  const [countdown, setCountdown] = useState(0)
  const [isConfirming, setConfirming] = useState(false)
  const [isAutoPaused, setAutoPaused] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState('')
  const [captureBytes, setCaptureBytes] = useState<CaptureBytes>({})
  const recorder = useRef<Awaited<ReturnType<typeof recordSession>> | null>(null)
  const meter = useRef<HTMLDivElement>(null)
  const checking = useRef<MediaStream | null>(null)
  const audio = useRef<AudioContext | null>(null)
  const isActive = state === 'recording' || state === 'paused'
  const micConstraints = () => ({
    deviceId: mic === 'default' ? undefined : { exact: mic },
    noiseSuppression: isClean && !isSavingSources,
    autoGainControl: isClean && !isSavingSources,
    echoCancellation: isClean && !isSavingSources,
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
  const resuming = useRef(false)
  const notifyDesktop = (next: 'idle' | 'recording' | 'paused') => {
    void desktop
      ?.recording(next)
      .then(setUnavailable)
      .catch(() => setUnavailable(['pause', 'stop']))
  }
  const pauseCurrent = (isAutomatic = false) => {
    const current = recorder.current
    if (!current || current.state === 'inactive') return
    resuming.current = false
    if (current.state === 'recording') {
      current.pause()
      setAutoPaused(isAutomatic)
      setSeconds(Math.floor(current.seconds()))
    }
    notifyDesktop('paused')
    setState('paused')
  }
  const pause = async () => {
    const current = recorder.current
    if (current?.state === 'recording') return pauseCurrent()
    if (current?.state !== 'paused' || resuming.current) return
    resuming.current = true
    try {
      if (desktop) setUnavailable(await desktop.recording('recording'))
      if (!resuming.current || current.state !== 'paused') return
      current.resume()
      setAutoPaused(false)
      setConfirming(false)
      setState('recording')
    } catch (reason) {
      pauseCurrent()
      notify(message(reason))
    } finally {
      resuming.current = false
    }
  }
  const stop = () => {
    const current = recorder.current
    if (!current || current.state === 'inactive') return
    if (desktop && current.state === 'paused') {
      if (!resuming.current) setConfirming(true)
      return
    }
    current.stop()
  }
  const confirmation = isConfirming
    ? {
        onCancel: () => setConfirming(false),
        onShare: () => {
          const current = recorder.current
          if (current?.state === 'paused' && !resuming.current) current.stop()
        },
      }
    : undefined

  const handleShortcut = useEffectEvent((command: string) => {
    if (command === 'reveal') pauseCurrent(true)
    if (command === 'pause') void pause()
    if (command === 'stop') stop()
  })
  useEffect(() => {
    void listMicrophones()
      .then(setDevices)
      .catch(() => setError('Microphones unavailable. Select No microphone to record silently.'))
    const remove = desktop?.onShortcut((command) => handleShortcut(command))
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
      const current = recorder.current
      if (current?.state === 'recording') setSeconds(Math.floor(current.seconds()))
      if (current) setCaptureBytes(current.bytes)
    }, 250)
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
    let mix: Awaited<ReturnType<typeof mixAudio>> | undefined
    let composite: Awaited<ReturnType<typeof compositeCamera>> | undefined
    const cleanup = () => {
      composite?.close()
      mix?.close?.()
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
      const options: CaptureOptions = {
        video: { frameRate: 30 },
        audio: isDesktopAudio
          ? { echoCancellation: false, autoGainControl: false, noiseSuppression: false }
          : false,
        selfBrowserSurface: 'exclude',
        surfaceSwitching: 'exclude',
        systemAudio: isDesktopAudio ? 'include' : 'exclude',
      }
      const screen = await navigator.mediaDevices.getDisplayMedia(options)
      dispose.current = cleanup
      const screenTrack = screen.getVideoTracks()[0]
      trackList.push(...screen.getTracks())
      const desktopTrack = isDesktopAudio ? screen.getAudioTracks()[0] : undefined
      if (isDesktopAudio && desktopTrack?.readyState !== 'live')
        throw Error(
          'Desktop audio was unavailable. Choose a source with audio sharing enabled or turn off Desktop audio.',
        )
      let microphone: MediaStreamTrack | undefined
      if (mic !== 'off') {
        const speech = await navigator.mediaDevices.getUserMedia({ audio: micConstraints() })
        trackList.push(...speech.getTracks())
        microphone = speech.getAudioTracks()[0]
        if (microphone?.readyState !== 'live')
          throw Error('Microphone unavailable. Select another microphone or mute it.')
      }
      if (!desktop && screenTrack.getSettings().displaySurface === 'monitor') {
        for (let remaining = 3; remaining > 0 && screen.active; remaining--) {
          setCountdown(remaining)
          await new Promise((resolve) => setTimeout(resolve, 1000))
        }
        setCountdown(0)
      }
      if (camera.stream) {
        composite = await compositeCamera(screen, camera.stream, camera.placement, () => {
          recorder.current?.stop('The camera overlay stopped working.')
        })
        setDisplay(screen)
        setRatio(composite.ratio)
      }
      if (screenTrack.readyState === 'ended') throw Error('Screen sharing ended')
      mix = await mixAudio([microphone, desktopTrack].filter((track) => track !== undefined))
      const cameraTrack = camera.stream?.getVideoTracks()[0]
      const originals = isSavingSources
        ? {
            screen: screenTrack,
            ...(cameraTrack && { camera: cameraTrack }),
            ...(microphone && { microphone }),
            ...(desktopTrack && { desktop: desktopTrack }),
          }
        : {}
      const name = title.trim() || 'Recording · ' + new Date().toLocaleString()
      recorder.current = await recordSession({
        title: name,
        scope: draftScope,
        combined: new MediaStream([composite?.track ?? screenTrack, ...mix.trackList]),
        originals,
        bitrate: Number(quality) * 1e6,
        finish: async (blob, originalList, report) => {
          setState('saving')
          cleanup()
          camera.clear()
          setDesktopAudio(false)
          setDisplay(undefined)
          try {
            await save(blob, name, !!microphone && isTranscribing, originalList, report)
            setTitle('')
          } catch (e) {
            const warning = report.warning ? report.warning + ' Nothing was uploaded. ' : ''
            setError(warning + message(e))
          } finally {
            notifyDesktop('idle')
            onBusy(false)
            setState('idle')
          }
        },
      })
      const session = recorder.current
      screenTrack.onended = () =>
        session.stop(
          desktop || session.state === 'paused' ? 'Screen sharing ended unexpectedly.' : undefined,
        )
      for (const track of [cameraTrack, microphone, desktopTrack]) {
        track?.addEventListener('ended', () => session.flag('A recording device disconnected.'), {
          once: true,
        })
      }
      setAutoPaused(false)
      setConfirming(false)
      setLabel(source?.name || screenTrack.label || 'Shared screen')
      setSeconds(0)
      setCaptureBytes({})
      notifyDesktop('recording')
      setState('recording')
    } catch (e) {
      cleanup()
      notifyDesktop('idle')
      camera.clear()
      setDisplay(undefined)
      onBusy(false)
      setError(message(e))
      setState('idle')
    }
  }
  return {
    camera,
    isSavingSources,
    keepSources,
    isDesktopAudio,
    setDesktopAudio,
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
    captureBytes,
    countdown,
    error,
    meter,
    isActive,
    isAutoPaused,
    confirmation,
    stopTest,
    checkMic,
    pause,
    stop,
    start,
  }
}
