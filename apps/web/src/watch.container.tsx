import { ApiError, api } from '@asyncvideo/api-client'
import { date, time } from '@asyncvideo/api-client/format'
import type { Brand, Playback } from '@asyncvideo/contracts'
import { Logo } from '@asyncvideo/ui/logo.atom'
import { SourceLink } from '@asyncvideo/ui/source-link.atom'
import { LockKeyhole, VideoOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

const Watch = () => {
  const token = location.pathname.split('/')[2]
  const [brand, setBrand] = useState<Brand>()
  useEffect(() => {
    void api<Brand>('/brand')
      .then(setBrand)
      .catch(() => setBrand({ name: 'Asyncvideo', logo: '', source: '' }))
  }, [])
  const root = '/watch/' + token
  const [video, setVideo] = useState<Playback>()
  const [error, setError] = useState('')
  const [isLocked, setLocked] = useState(false)
  const player = useRef<HTMLVideoElement>(null)
  const load = async (password?: string) => {
    try {
      if (password) await api(root + '/unlock', 'POST', { password })
      const data = await api<Playback>(root)
      setVideo(data)
      setLocked(false)
      setError('')
      document.title = data.title
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setLocked(true)
        if (password) setError('Incorrect password')
        return
      }
      setError('This video is private or the link has expired.')
    }
  }
  useEffect(() => {
    void load()
  }, [])
  useEffect(() => {
    if (!video || !player.current) return
    const el = player.current
    const url = '/api' + root + '/index.m3u8'
    let destroy: (() => void) | undefined
    let isDisposed = false
    const failed = () => setError('Playback failed. Refresh to check access.')
    if (el.canPlayType('application/vnd.apple.mpegurl')) el.src = url
    if (!el.canPlayType('application/vnd.apple.mpegurl'))
      void import('hls.js')
        .then(({ default: Hls }) => {
          if (isDisposed) return
          if (!Hls.isSupported()) return failed()
          const hls = new Hls({ maxBufferLength: 25 })
          hls.loadSource(url)
          hls.attachMedia(el)
          hls.on(Hls.Events.ERROR, (_, data) => {
            if (data.fatal) failed()
          })
          destroy = () => hls.destroy()
        })
        .catch(failed)
    const session = crypto.randomUUID()
    let isStarted = false,
      elapsed = 0,
      previous = 0,
      lastSent = -1
    const report = () => {
      const seconds = Math.min(86400, Math.floor(elapsed))
      if (!isStarted || seconds === lastSent) return
      lastSent = seconds
      void fetch('/api' + root + '/play', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({ session, seconds }),
      }).catch(() => {
        lastSent = -1
      })
    }
    el.onplaying = () => {
      isStarted = true
      previous = el.currentTime
      report()
    }
    el.ontimeupdate = () => {
      const change = el.currentTime - previous
      previous = el.currentTime
      if (!el.seeking && change > 0 && change < 3) elapsed += change
      if (elapsed - lastSent >= 5) report()
    }
    el.onseeked = () => {
      previous = el.currentTime
    }
    el.onpause = report
    el.onended = report
    el.onerror = failed
    window.addEventListener('pagehide', report)
    return () => {
      isDisposed = true
      window.removeEventListener('pagehide', report)
      destroy?.()
    }
  }, [video])
  return (
    <div className="watch">
      <header className="row spread">
        <Logo brand={brand} />
        <SourceLink brand={brand} />
      </header>
      {video ? (
        <main>
          <video ref={player} playsInline controls poster={'/api' + root + '/poster.jpg'}>
            {video.captions && (
              <track src={'/api' + root + '/captions.vtt'} label="Captions" kind="captions" default />
            )}
          </video>
          <div className="row spread">
            <div>
              <h1>{video.title}</h1>
              <p>
                {date(video.created)} · {time(video.duration)}
              </p>
            </div>
            <select
              aria-label="Playback speed"
              defaultValue="1"
              onChange={(e) => {
                player.current!.playbackRate = Number(e.target.value)
              }}
            >
              {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
          </div>
          {error && <p role="alert">{error}</p>}
        </main>
      ) : isLocked ? (
        <form
          className="stack gate"
          onSubmit={(e) => {
            e.preventDefault()
            void load(String(new FormData(e.currentTarget).get('password')))
          }}
        >
          <LockKeyhole />
          <h2>Enter the video password</h2>
          <input placeholder="Password" required type="password" name="password" />
          {error && <p role="alert">{error}</p>}
          <button className="primary">Watch video</button>
        </form>
      ) : error ? (
        <div className="gate stack">
          <VideoOff />
          <h2>Video unavailable</h2>
          <p>{error}</p>
        </div>
      ) : (
        <p>Loading video…</p>
      )}
    </div>
  )
}
export default Watch
