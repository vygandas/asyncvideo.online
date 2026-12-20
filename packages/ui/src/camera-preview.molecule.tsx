import { Move, UserRound } from 'lucide-react'
import type { CSSProperties, KeyboardEventHandler, PointerEventHandler, RefCallback } from 'react'
import { minSize, maxSize } from './camera-layout.util'

interface CameraPreviewProps {
  ratio: number
  position: CSSProperties
  size: number
  webcam?: RefCallback<HTMLVideoElement>
  screen?: RefCallback<HTMLVideoElement>
  onDragStart: PointerEventHandler<HTMLButtonElement>
  onDrag: PointerEventHandler<HTMLButtonElement>
  onKey: KeyboardEventHandler<HTMLButtonElement>
  onSize: (size: number) => void
}

export const CameraPreview = ({
  ratio,
  position,
  size,
  webcam,
  screen,
  onDragStart,
  onDrag,
  onKey,
  onSize,
}: CameraPreviewProps) => (
  <div className="camera-preview">
    <div
      className="camera-stage"
      style={{ aspectRatio: ratio, width: Math.min(1, ratio * 0.68) * 100 + '%' }}
    >
      {screen && (
        <video
          className="camera-screen"
          ref={screen}
          muted
          autoPlay
          playsInline
          disablePictureInPicture
          aria-hidden="true"
        />
      )}
      {!screen && (
        <span className="camera-guide">
          <Move /> Drag to position
        </span>
      )}
      <button
        type="button"
        className="camera-bubble-button"
        aria-label="Move camera circle"
        title="Drag or use arrow keys to move"
        style={position}
        onPointerDown={onDragStart}
        onPointerMove={onDrag}
        onKeyDown={onKey}
      >
        {webcam ? (
          <video
            className="camera-feed"
            ref={webcam}
            muted
            autoPlay
            playsInline
            disablePictureInPicture
            aria-hidden="true"
          />
        ) : (
          <UserRound />
        )}
      </button>
    </div>
    <label className="row camera-size">
      Circle size
      <input
        className="camera-size-input"
        aria-label="Camera size"
        type="range"
        min={minSize}
        max={maxSize}
        value={size}
        onChange={(event) => onSize(event.target.valueAsNumber)}
      />
      <span>{size}%</span>
    </label>
  </div>
)
