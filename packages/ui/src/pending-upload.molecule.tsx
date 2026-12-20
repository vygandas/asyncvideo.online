import { TriangleAlert, Download, RefreshCw, Upload, X } from 'lucide-react'
interface PendingProps {
  title: string
  progress: string
  warning?: string
  isDownloadable?: boolean
  isPaused: boolean
  onRetry: () => void
  onDownload: () => void
  onDiscard: () => void
  onCancel?: () => void
}
export const PendingUpload = ({
  title,
  progress,
  warning,
  isDownloadable = true,
  isPaused,
  onRetry,
  onDownload,
  onDiscard,
  onCancel,
}: PendingProps) => (
  <div className="line panel pending">
    {warning ? <TriangleAlert /> : <Upload />}
    <div className="grow">
      {title}
      {warning ? <p role="alert">{warning}</p> : <small>{progress}</small>}
      {onCancel && (
        <button className="upload-cancel-button text" onClick={onCancel}>
          Cancel server upload
        </button>
      )}
    </div>
    {isDownloadable && (
      <button className="upload-backup-button icon" aria-label="Save local copy" onClick={onDownload}>
        <Download />
      </button>
    )}
    {isPaused && !warning && (
      <button className="upload-retry-button icon" aria-label="Retry upload" onClick={onRetry}>
        <RefreshCw />
      </button>
    )}
    {isPaused && (
      <button className="upload-discard-button icon" aria-label="Discard local copy" onClick={onDiscard}>
        <X />
      </button>
    )}
  </div>
)
