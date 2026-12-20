import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { Controls } from './controls.organism'
const meta = { component: Controls, title: 'organism/Controls' } satisfies Meta<typeof Controls>
export default meta
type Story = StoryObj<typeof meta>
export const Recording: Story = {
  args: {
    state: 'recording',
    seconds: 42,
    isDesktop: true,
    label: 'Design review',
    pause: fn(),
    stop: fn(),
  },
}
export const Paused: Story = {
  args: {
    state: 'paused',
    seconds: 42,
    isDesktop: true,
    label: 'Design review',
    pause: fn(),
    stop: fn(),
  },
}

export const Reopened: Story = {
  args: { ...Paused.args, seconds: 19, isAutoPaused: true },
}

export const ConfirmDuration: Story = {
  args: { ...Reopened.args, confirmation: { onCancel: fn(), onShare: fn() } },
}
