import { time } from '@asyncvideo/api-client/format'
import { Pause, Play, Square } from 'lucide-react'
interface ControlsProps {
  state: string
  label: string
  seconds: number
  isDesktop: boolean
  pause: () => void
  stop: () => void
}
export const Controls = ({ state, label, seconds, isDesktop, pause, stop }: ControlsProps) => (
  <div className="recording">
    <div className="row center">
      <span className={'dot ' + state} />
      {state === 'paused' ? 'Paused' : 'Recording'}
    </div>
    <div className="clock">{time(seconds)}</div>
    <p>{label}</p>
    <div className="row center">
      <button onClick={pause}>
        {state === 'paused' ? (
          <>
            <Play /> Resume
          </>
        ) : (
          <>
            <Pause /> Pause
          </>
        )}
      </button>
      <button className="primary" onClick={stop}>
        <Square fill="currentColor" /> Stop & share
      </button>
    </div>
    {isDesktop && <small>Ctrl / ⌘ + Shift + P to pause, S to stop</small>}
  </div>
)
