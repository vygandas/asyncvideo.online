import { Download, RefreshCw, Upload, X } from 'lucide-react'
interface PendingProps {
  title: string
  progress: string
  isPaused: boolean
  onRetry: () => void
  onDownload: () => void
  onDiscard: () => void
}
export const PendingUpload = ({
  title,
  progress,
  isPaused,
  onRetry,
  onDownload,
  onDiscard,
}: PendingProps) => (
  <div className="line panel pending">
    <Upload />
    <div className="grow">
      {title}
      <small>{progress}</small>
    </div>
    <button className="upload-backup-button icon" aria-label="Save local copy" onClick={onDownload}>
      <Download />
    </button>
    {isPaused && (
      <>
        <button className="upload-retry-button icon" aria-label="Retry upload" onClick={onRetry}>
          <RefreshCw />
        </button>
        <button
          className="upload-discard-button icon"
          aria-label="Discard local copy"
          onClick={onDiscard}
        >
          <X />
        </button>
      </>
    )}
  </div>
)
