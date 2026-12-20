import { time } from '@asyncvideo/api-client/format'
import { Pause, Play, Square } from 'lucide-react'
interface ControlsProps {
  unavailableList?: string[]
  state: string
  label: string
  seconds: number
  isDesktop: boolean
  pause: () => void
  stop: () => void
}
export const Controls = ({
  unavailableList = [],
  state,
  label,
  seconds,
  isDesktop,
  pause,
  stop,
}: ControlsProps) => (
  <div className="recording">
    <div className="row center">
      <span className={'dot ' + state} />
      {state === 'paused' ? 'Paused' : 'Recording'}
    </div>
    <div className="clock">{time(seconds)}</div>
    <p>{label}</p>
    <div className="row center">
      <button className="recorder-pause-button" onClick={pause}>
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
      <button className="recorder-stop-button primary" onClick={stop}>
        <Square fill="currentColor" /> Stop & share
      </button>
    </div>
    {isDesktop && unavailableList.length > 0 && (
      <small>
        Unavailable shortcuts · {unavailableList.join(', ')}. Use the controls here or in the tray.
      </small>
    )}
    {isDesktop && !unavailableList.length && <small>Ctrl / ⌘ + Shift + P to pause, S to stop</small>}
  </div>
)
