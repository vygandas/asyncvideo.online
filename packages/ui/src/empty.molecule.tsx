import { Mic, Play } from 'lucide-react'
interface EmptyProps {
  isSearch: boolean
}
export const Empty = ({ isSearch }: EmptyProps) => {
  return (
    <div className="empty">
      <div className="art">
        <div className="tile back" />
        <div className="tile front">
          <i />
          <span>
            <Play fill="currentColor" />
          </span>
          <b />
        </div>
        <div className="bubble">
          <Mic />
        </div>
      </div>
      <h2>{isSearch ? 'No matching videos' : 'Your first video starts here'}</h2>
      <p>{isSearch ? 'Try another search.' : 'Record your screen or upload a video to share a link.'}</p>
    </div>
  )
}
