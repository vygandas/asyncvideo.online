import { ApiError, api } from '@asyncvideo/api-client'
import { date, time } from '@asyncvideo/api-client/format'
import { usePlayback } from './playback.hook'
import { brandSchema, type Brand } from '@asyncvideo/contracts/brand.model'
import { playbackSchema, type Playback } from '@asyncvideo/contracts/playback.model'
import { Logo } from '@asyncvideo/ui/logo.atom'
import { SourceLink } from '@asyncvideo/ui/source-link.container'
import { LockKeyhole, VideoOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

const Watch = () => {
  const token = location.pathname.split('/')[2]
  const [brand, setBrand] = useState<Brand>()
  useEffect(() => {
    void api('/brand')
      .then((data) => brandSchema.parse(data))
      .then(setBrand)
      .catch(() => setBrand({ name: 'Asyncvideo', logo: '', source: '' }))
  }, [])
  const root = '/watch/' + token
  const [video, setVideo] = useState<Playback>()
  const [error, setError] = useState('')
  const [isLocked, setLocked] = useState(false)
  const player = useRef<HTMLVideoElement>(null)
  const display = (data: Playback) => {
    setVideo(data)
    setLocked(false)
    setError('')
    document.title = data.title
  }
  const onFailure = (e: unknown, isRetry = false) => {
    if (e instanceof ApiError && e.status === 401) {
      setLocked(true)
      if (isRetry) setError('Incorrect password')
      return
    }
    setError(
      e instanceof ApiError && e.status === 404
        ? 'This video is private or the link has expired.'
        : 'Could not load this video. Please try again.',
    )
  }
  const load = async (password: string) => {
    try {
      await api(root + '/unlock', 'POST', { password })
      display(playbackSchema.parse(await api(root)))
    } catch (error) {
      onFailure(error, true)
    }
  }
  useEffect(() => {
    void api(root)
      .then((data) => display(playbackSchema.parse(data)))
      .catch(onFailure)
  }, [root])
  usePlayback(root, player, video, setError)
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
              className="playback-speed-select"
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
          <input
            className="playback-password-input"
            placeholder="Password"
            required
            type="password"
            name="password"
          />
          {error && <p role="alert">{error}</p>}
          <button className="playback-unlock-button primary">Watch video</button>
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
