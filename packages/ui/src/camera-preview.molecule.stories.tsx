import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { CameraPreview } from './camera-preview.molecule'

const meta = {
  component: CameraPreview,
  title: 'molecule/Camera preview',
  args: {
    ratio: 16 / 9,
    size: 28,
    position: { left: '2%', top: '68.5%', width: '15.75%' },
    onDragStart: fn(),
    onDrag: fn(),
    onKey: fn(),
    onSize: fn(),
  },
} satisfies Meta<typeof CameraPreview>

export default meta
type Story = StoryObj<typeof meta>
export const LowerLeft: Story = {}
export const UpperRight: Story = {
  args: { position: { left: '75.5%', top: '3.5%', width: '22.5%' }, size: 40 },
}
