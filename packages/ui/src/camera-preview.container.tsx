import { useCallback, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { CameraPreview } from './camera-preview.molecule'
import type { CameraLayout } from './camera-layout.interface'
import { cameraBounds } from './camera-layout.util'

interface PlacementProps {
  webcam: MediaStream
  screen?: MediaStream
  ratio: number
  layout: CameraLayout
  onChange: (layout: CameraLayout) => void
}

const stepByKey = new Map([
  ['ArrowLeft', [-1, 0]],
  ['ArrowRight', [1, 0]],
  ['ArrowUp', [0, -1]],
  ['ArrowDown', [0, 1]],
])

export const CameraPlacement = ({ webcam, screen, ratio, layout, onChange }: PlacementProps) => {
  const offset = useRef({ x: 0, y: 0 })
  const attachCamera = useCallback(
    (element: HTMLVideoElement | null) => {
      if (element) element.srcObject = webcam
    },
    [webcam],
  )
  const attachScreen = useCallback(
    (element: HTMLVideoElement | null) => {
      if (element) element.srcObject = screen ?? null
    },
    [screen],
  )
  const start = (event: PointerEvent<HTMLButtonElement>) => {
    if (!event.isPrimary || event.button !== 0) return
    const element = event.currentTarget
    const box = element.getBoundingClientRect()
    offset.current = { x: event.clientX - box.left, y: event.clientY - box.top }
    element.setPointerCapture(event.pointerId)
  }
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const stage = event.currentTarget.parentElement?.getBoundingClientRect()
    if (!stage?.width || !stage.height) return
    const bounds = cameraBounds(stage.width, stage.height, { ...layout, x: 0, y: 0 })
    onChange({
      x: (event.clientX - stage.left - offset.current.x - bounds.left) / bounds.travelX,
      y: (event.clientY - stage.top - offset.current.y - bounds.top) / bounds.travelY,
      size: layout.size,
    })
  }
  const key = (event: KeyboardEvent<HTMLButtonElement>) => {
    const deltaList = stepByKey.get(event.key)
    if (!deltaList) return
    event.preventDefault()
    const step = event.shiftKey ? 0.2 : 0.05
    onChange({ ...layout, x: layout.x + step * deltaList[0], y: layout.y + step * deltaList[1] })
  }
  const bounds = cameraBounds(ratio, 1, layout)
  return (
    <CameraPreview
      ratio={ratio}
      size={layout.size}
      position={{
        left: (bounds.left / ratio) * 100 + '%',
        top: bounds.top * 100 + '%',
        width: (bounds.diameter / ratio) * 100 + '%',
      }}
      webcam={attachCamera}
      screen={screen ? attachScreen : undefined}
      onDragStart={start}
      onDrag={move}
      onKey={key}
      onSize={(size) => onChange({ ...layout, size })}
    />
  )
}
