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

export const ShortVideo: Story = {
  args: {
    isPaused: true,
    warning:
      'The server video is only 00:19 of 01:05 recorded. Save the local files before discarding them.',
  },
}
export const SourcesOnly: Story = {
  args: {
    isPaused: true,
    isDownloadable: false,
    warning: 'The video encoder stopped unexpectedly. Save the available files locally.',
  },
}

export const InterruptedTransfer: Story = {
  args: { isPaused: true, progress: 'Offline · retrying shortly', onCancel: fn() },
}
export const Cancelled: Story = {
  args: {
    isPaused: true,
    warning: 'Server upload cancelled. Your local files are still available to save.',
  },
}
