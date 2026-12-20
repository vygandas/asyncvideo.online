import { HardDrive, Clock3, TriangleAlert } from 'lucide-react'

interface UploadHealthProps {
  storage: string
  recorded?: string
  queue?: string
  warning?: string
  stall?: string
}

export const UploadHealth = ({ storage, recorded, queue, warning, stall }: UploadHealthProps) => (
  <div className="upload-health">
    <small className="upload-capacity">
      <HardDrive />
      {storage}
    </small>
    {recorded && <small className="upload-recorded">{recorded}</small>}
    {queue && (
      <small className="upload-queue">
        <Clock3 />
        {queue}
      </small>
    )}
    {warning && (
      <p className="upload-warning" role="alert">
        <TriangleAlert />
        {warning}
      </p>
    )}
    {stall && (
      <p className="upload-warning" role="alert">
        <Clock3 />
        {stall}
      </p>
    )}
  </div>
)
