import { time } from '@asyncvideo/api-client/format'
import { Pause, Play, Square } from 'lucide-react'
interface StopConfirmation {
  onCancel: () => void
  onShare: () => void
}
interface ControlsProps {
  confirmation?: StopConfirmation
  unavailableList?: string[]
  isAutoPaused?: boolean
  state: string
  label: string
  seconds: number
  isDesktop: boolean
  pause: () => void
  stop: () => void
}
export const Controls = ({
  unavailableList = [],
  isAutoPaused = false,
  confirmation,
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
    {confirmation ? (
      <>
        <p className="pause-notice" role="alert">
          Share only {time(seconds)}? Nothing was recorded while paused.
        </p>
        <div className="row center">
          <button className="confirm-share-button" onClick={confirmation.onShare}>
            Share {time(seconds)}
          </button>
          <button className="cancel-share-button primary" onClick={confirmation.onCancel}>
            Cancel
          </button>
        </div>
      </>
    ) : (
      <>
        {isAutoPaused ? (
          <p className="pause-notice" role="alert">
            Reopening the recorder paused all inputs. Choose Resume to keep recording.
          </p>
        ) : (
          <p>{label}</p>
        )}
        <div className="row center">
          <button className={'recorder-pause-button' + (isAutoPaused ? ' primary' : '')} onClick={pause}>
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
          <button className={'recorder-stop-button' + (isAutoPaused ? '' : ' primary')} onClick={stop}>
            <Square fill="currentColor" /> Stop & share
          </button>
        </div>
      </>
    )}
    {isDesktop && unavailableList.length > 0 && (
      <small>
        Unavailable shortcuts · {unavailableList.join(', ')}. Use the controls here or in the tray.
      </small>
    )}
    {isDesktop && !unavailableList.length && <small>Ctrl / ⌘ + Shift + P to pause, S to stop</small>}
  </div>
)
