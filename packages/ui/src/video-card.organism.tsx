import { date, time } from '@asyncvideo/api-client/format'
import type { Video } from '@asyncvideo/contracts/video.model'
import { Copy, Ellipsis, Eye, Film, Link2, LockKeyhole, Play, RefreshCw } from 'lucide-react'
interface CardProps {
  video: Video
  isCompact: boolean
  onPlay: () => void
  onEdit: () => void
  onRetry: () => void
  onCopy: () => void
  onCancel?: () => void
}
export const VideoCard = ({
  video,
  isCompact,
  onPlay,
  onEdit,
  onCopy,
  onRetry,
  onCancel,
}: CardProps) => (
  <article className="video-card">
    {!isCompact && (
      <button
        className="video-thumbnail-button thumb"
        disabled={video.status !== 'ready'}
        aria-label={'Watch ' + video.title}
        onClick={onPlay}
      >
        {video.status === 'ready' ? (
          <>
            <img src={'/api/watch/' + video.token + '/poster.jpg'} alt="" />
            <span className="play">
              <Play fill="white" />
            </span>
            <span className="length">{time(video.duration)}</span>
          </>
        ) : (
          <>
            <Film />
            {video.status}
          </>
        )}
      </button>
    )}
    <div className="details row">
      <div className="grow">
        <button
          className="video-title-button title"
          onClick={onPlay}
          disabled={video.status !== 'ready'}
          title={video.title}
        >
          {video.title}
        </button>
        <small className="row">
          {date(video.created)}
          <span>·</span>
          {video.status === 'ready' ? (
            <>
              <Eye />
              {video.views}
              <span>·</span>
              {video.access === 'private' ? <LockKeyhole /> : <Link2 />}
              {video.access}
            </>
          ) : (
            video.status
          )}
        </small>
        {onCancel && (
          <button className="upload-cancel-button text" onClick={onCancel}>
            Cancel server upload
          </button>
        )}
      </div>
      {video.status === 'ready' && video.access !== 'private' && (
        <button
          className="video-copy-button icon"
          title="Copy link"
          aria-label="Copy link"
          onClick={onCopy}
        >
          <Copy />
        </button>
      )}
      {video.status === 'failed' && (
        <button className="video-retry-button icon" aria-label="Retry processing" onClick={onRetry}>
          <RefreshCw />
        </button>
      )}
      <button
        className="video-manage-button icon"
        title="Manage video"
        aria-label="Manage video"
        onClick={onEdit}
      >
        <Ellipsis />
      </button>
    </div>
  </article>
)
