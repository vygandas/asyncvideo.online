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
