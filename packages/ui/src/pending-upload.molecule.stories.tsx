import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { PendingUpload } from './pending-upload.molecule'
const meta = {
  component: PendingUpload,
  title: 'molecule/PendingUpload',
  args: {
    title: 'Intro',
    isPaused: false,
    progress: 'Uploading 40%',
    onDownload: fn(),
    onRetry: fn(),
    onDiscard: fn(),
  },
} satisfies Meta<typeof PendingUpload>
export default meta
type Story = StoryObj<typeof meta>
export const Uploading: Story = {}
export const Paused: Story = { args: { isPaused: true, progress: 'Offline' } }
