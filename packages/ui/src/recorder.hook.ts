import { desktop, message, type Source } from '@asyncvideo/api-client'
import { useEffect, useRef, useState } from 'react'

export interface RecorderProps {
  whisper: boolean
  save: (blob: Blob, title: string, transcribe: boolean) => Promise<void>
  onBusy: (isActive: boolean) => void
}
export const useRecorder = ({ whisper, save, onBusy }: RecorderProps) => {
  const [title, setTitle] = useState('')
  const [mic, setMic] = useState(localStorage.getItem('microphone') || 'default')
  const [isClean, setClean] = useState(localStorage.getItem('clean') !== 'false')
  const [quality, setQuality] = useState(localStorage.getItem('quality') || '4')
  const [transcribe, setTranscribe] = useState(localStorage.getItem('speech') === 'true' && whisper)
  const [deviceList, setDevices] = useState<MediaDeviceInfo[]>([])
  const [sourceList, setSources] = useState<Source[]>([])
  const [state, setState] = useState<'idle' | 'picking' | 'recording' | 'paused' | 'saving'>('idle')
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
  const list = async () => {
    setDevices(
      (await navigator.mediaDevices.enumerateDevices()).filter(
        (d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default',
      ),
    )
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
      await list()
      const context = (audio.current = new AudioContext())
      const analyser = context.createAnalyser()
      context.createMediaStreamSource(stream).connect(analyser)
      const values = new Uint8Array(analyser.frequencyBinCount)
      const tick = () => {
        if (!meter.current || checking.current !== stream) return
        analyser.getByteFrequencyData(values)
        meter.current.style.width = Math.max(...values) / 2.55 + '%'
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
  const pause = () => {
    const current = recorder.current
    if (current?.state === 'recording') {
      current.pause()
      setState('paused')
      return
    }
    if (current?.state === 'paused') {
      current.resume()
      setState('recording')
    }
  }
  const stop = () => {
    const current = recorder.current
    if (current && current.state !== 'inactive') current.stop()
  }
  useEffect(() => {
    void list().catch(() =>
      setError('Microphones unavailable. Select No microphone to record silently.'),
    )
    const remove = desktop?.onShortcut((command) => (command === 'pause' ? pause() : stop()))
    return () => {
      remove?.()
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
      trackList.push(...screen.getVideoTracks())
      if (mic !== 'off') {
        const speech = await navigator.mediaDevices.getUserMedia({ audio: micConstraints() })
        trackList.push(...speech.getAudioTracks())
      }
      if (trackList[0].readyState === 'ended') throw Error('Screen sharing ended')
      const mimeType = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find((v) =>
        MediaRecorder.isTypeSupported(v),
      )
      const current = (recorder.current = new MediaRecorder(new MediaStream(trackList), {
        mimeType,
        videoBitsPerSecond: Number(quality) * 1e6,
      }))
      const chunkList: Blob[] = []
      current.ondataavailable = (event) => {
        if (event.data.size) chunkList.push(event.data)
      }
      current.onstop = async () => {
        setState('saving')
        trackList.forEach((t) => t.stop())
        try {
          const name = title.trim() || 'Recording · ' + new Date().toLocaleString()
          await save(new Blob(chunkList, { type: current.mimeType }), name, mic !== 'off' && transcribe)
          setTitle('')
        } catch (e) {
          setError(message(e))
        } finally {
          void desktop?.recording(false)
          onBusy(false)
          setState('idle')
        }
      }
      trackList[0].onended = stop
      current.start(1000)
      setLabel(source?.name || trackList[0].label || 'Shared screen')
      setSeconds(0)
      void desktop?.recording(true)
      setState('recording')
    } catch (e) {
      trackList.forEach((t) => t.stop())
      onBusy(false)
      setError(message(e))
      setState('idle')
    }
  }
  return {
    title,
    setTitle,
    mic,
    setMic,
    isClean,
    setClean,
    quality,
    setQuality,
    transcribe,
    setTranscribe,
    deviceList,
    sourceList,
    setSources,
    state,
    setState,
    label,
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
