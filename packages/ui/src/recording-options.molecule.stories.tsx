import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { RecordingOptions } from './recording-options.molecule'
const meta = {
  component: RecordingOptions,
  title: 'molecule/Recording options',
  args: {
    isDesktopAudio: false,
    isSavingSources: false,
    isDesktop: false,
    isDisabled: false,
    onDesktopAudio: fn(),
    onKeepSources: fn(),
  },
} satisfies Meta<typeof RecordingOptions>
export default meta
type Story = StoryObj<typeof meta>
export const Combined: Story = {}
export const AllSources: Story = { args: { isSavingSources: true, isDesktopAudio: true } }
export const Desktop: Story = { args: { isDesktop: true, isDesktopAudio: true } }
