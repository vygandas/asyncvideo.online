import { useEffect, type RefObject } from 'react'
import { PlayDto } from '@asyncvideo/contracts/request.dto'
import type { Playback } from '@asyncvideo/contracts/playback.model'
export const usePlayback = (
  root: string,
  player: RefObject<HTMLVideoElement | null>,
  video: Playback | undefined,
  onFailure: (text: string) => void,
) => {
  useEffect(() => {
    if (!video || !player.current) return
    const el = player.current
    const url = '/api' + root + '/index.m3u8'
    let destroy: (() => void) | undefined
    let isDisposed = false
    const failed = () => onFailure('Playback failed. Refresh to check access.')
    if (el.canPlayType('application/vnd.apple.mpegurl')) el.setAttribute('src', url)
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
        body: JSON.stringify(PlayDto.parse({ session, seconds })),
      }).catch(() => {
        lastSent = -1
      })
    }
    const controller = new AbortController()
    const { signal } = controller
    el.addEventListener(
      'playing',
      () => {
        isStarted = true
        previous = el.currentTime
        report()
      },
      { signal },
    )
    el.addEventListener(
      'timeupdate',
      () => {
        const change = el.currentTime - previous
        previous = el.currentTime
        if (!el.seeking && change > 0 && change < 3) elapsed += change
        if (elapsed - lastSent >= 5) report()
      },
      { signal },
    )
    el.addEventListener(
      'seeked',
      () => {
        previous = el.currentTime
      },
      { signal },
    )
    el.addEventListener('pause', report, { signal })
    el.addEventListener('ended', report, { signal })
    el.addEventListener('error', failed, { signal })
    window.addEventListener('pagehide', report, { signal })
    return () => {
      isDisposed = true
      controller.abort()
      destroy?.()
    }
  }, [video, root, player, onFailure])
}
