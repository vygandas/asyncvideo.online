import { Layers, Volume2 } from 'lucide-react'

interface RecordingOptionsProps {
  isDesktopAudio: boolean
  isSavingSources: boolean
  isDisabled: boolean
  isDesktop: boolean
  onDesktopAudio: (isEnabled: boolean) => void
  onKeepSources: (isEnabled: boolean) => void
}

export const RecordingOptions = ({
  isDesktopAudio,
  isSavingSources,
  isDisabled,
  isDesktop,
  onDesktopAudio,
  onKeepSources,
}: RecordingOptionsProps) => (
  <div className="recording-options">
    <div className="recording-options-row">
      <label className="check">
        <input
          type="checkbox"
          className="desktop-audio-input"
          checked={isDesktopAudio}
          disabled={isDisabled}
          onChange={(event) => onDesktopAudio(event.target.checked)}
        />
        <Volume2 /> Desktop audio
      </label>
      <label className="check">
        <input
          type="checkbox"
          className="save-sources-input"
          checked={isSavingSources}
          disabled={isDisabled}
          onChange={(event) => onKeepSources(event.target.checked)}
        />
        <Layers /> Keep separate sources
      </label>
    </div>
    {isDesktopAudio && (
      <small>
        {isDesktop
          ? 'Includes all system sound, even when recording one window.'
          : 'Enable audio in the share picker. A tab may only share its own sound.'}
      </small>
    )}
    {isSavingSources && (
      <small>
        Also upload private files for each active input, including the full camera frame and unprocessed
        mic. Uses extra storage.
      </small>
    )}
  </div>
)
