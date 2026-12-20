import type { CameraLayout } from './camera-layout.interface'

export const defaultLayout: CameraLayout = { x: 0, y: 1, size: 28 }
export const minSize = 14
export const maxSize = 46

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export const constrainLayout = ({ x, y, size }: CameraLayout): CameraLayout => ({
  x: clamp(x, 0, 1),
  y: clamp(y, 0, 1),
  size: clamp(size, minSize, maxSize),
})

export const cameraBounds = (width: number, height: number, layout: CameraLayout) => {
  const edge = Math.min(width, height)
  const diameter = (layout.size / 100) * edge
  const gap = edge * 0.035
  const travelX = width - 2 * gap - diameter
  const travelY = height - 2 * gap - diameter
  return {
    left: gap + layout.x * travelX,
    top: gap + layout.y * travelY,
    diameter,
    travelX,
    travelY,
  }
}
