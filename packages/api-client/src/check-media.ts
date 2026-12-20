import type { Video } from '@asyncvideo/contracts/video.model'
import { desktop } from './desktop.ts'
import { verifyPlayback } from './playback-check.util.ts'

export const checkMedia = (video: Video) =>
  verifyPlayback(video.duration, async (asset) => {
    const isPublic = video.access === 'unlisted'
    if (desktop) return desktop.readAsset(video.token, asset, isPublic)
    const response = await fetch('/api/watch/' + video.token + '/' + asset, {
      credentials: isPublic ? 'omit' : 'same-origin',
      signal: AbortSignal.timeout(30000),
      redirect: 'error',
      cache: 'no-store',
    })
    if (!response.ok) throw Error('Playback unavailable')
    return new Uint8Array(await response.arrayBuffer())
  })
