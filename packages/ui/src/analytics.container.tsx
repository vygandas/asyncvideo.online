import { time } from '@asyncvideo/api-client/format'
import type { Video } from '@asyncvideo/contracts/video.model'

interface AnalyticsProps {
  videoList: Video[]
}
export const Analytics = ({ videoList }: AnalyticsProps) => {
  const readyList = videoList.filter((v) => v.status === 'ready').sort((a, b) => b.views - a.views)
  const views = readyList.reduce((n, v) => n + v.views, 0)
  const seconds = readyList.reduce((n, v) => n + v.seconds, 0)
  return (
    <>
      <p>Each playback session counts once. Watch time excludes skipped sections.</p>
      <div className="stats">
        {[
          ['Plays', views],
          ['Watch time', time(seconds)],
          ['Average per play', time(seconds / (views || 1))],
        ].map(([label, value]) => (
          <div key={label} className="panel">
            <small>{label}</small>
            <h2>{value}</h2>
          </div>
        ))}
      </div>
      <div className="panel">
        <div className="line">
          <strong className="grow">Video</strong>
          <small>Plays</small>
          <small>Watch time</small>
        </div>
        {readyList.map((video) => (
          <div className="line" key={video.id}>
            <span className="grow">{video.title}</span>
            <span>{video.views}</span>
            <span>{time(video.seconds)}</span>
          </div>
        ))}
        {!readyList.length && (
          <div className="blank">Your videos will appear here after processing.</div>
        )}
      </div>
    </>
  )
}
