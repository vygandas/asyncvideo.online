import { Download, HardDrive, Trash2 } from 'lucide-react'
import type { DraftTrack } from './draft.interface'

interface LocalRecordingProps {
  title: string
  description: string
  trackList: DraftTrack[]
  onSave: (track: DraftTrack) => void
  onDiscard?: () => void
}

export const LocalRecording = ({
  title,
  description,
  trackList,
  onSave,
  onDiscard,
}: LocalRecordingProps) => (
  <section className="local-recording panel line pending">
    <HardDrive />
    <div className="grow">
      <strong>{title}</strong>
      <small>{description}</small>
      {trackList.map((track) => (
        <button
          key={track}
          className="local-save-button pending-source-button text"
          onClick={() => onSave(track)}
        >
          <Download />
          Save {track}
        </button>
      ))}
    </div>
    {onDiscard && (
      <button className="draft-discard-button icon" aria-label="Discard draft" onClick={onDiscard}>
        <Trash2 />
      </button>
    )}
  </section>
)
