import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { LocalRecording } from './local-recording.molecule'

const meta = {
  component: LocalRecording,
  title: 'molecule/LocalRecording',
  args: {
    title: 'Sprint demo',
    description:
      'Recording interrupted. The last few seconds may be missing. Saved on this device only.',
    trackList: ['combined', 'screen', 'camera', 'microphone', 'desktop'],
    onSave: fn(),
    onDiscard: fn(),
  },
} satisfies Meta<typeof LocalRecording>
export default meta
type Story = StoryObj<typeof meta>
export const Interrupted: Story = {}
export const Offline: Story = {
  args: { trackList: ['combined'], onDiscard: undefined },
}
export const PausedUpload: Story = {
  args: {
    description: 'Upload paused. Connect to the same account to resume.',
    onDiscard: undefined,
  },
}
export const HeldSources: Story = {
  args: {
    description: 'An encoder produced an empty file. Save the available files locally.',
    trackList: ['screen', 'camera', 'microphone'],
    onDiscard: undefined,
  },
}
