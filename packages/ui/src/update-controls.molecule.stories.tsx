import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { UpdateControls } from './update-controls.molecule'

const meta = {
  component: UpdateControls,
  title: 'molecule/UpdateControls',
  args: {
    version: '0.1.0',
    label: 'Check for updates',
    status: 'You choose when to download and install.',
    isDisabled: false,
    isAutomatic: false,
    onAction: fn(),
    onChange: fn(),
  },
} satisfies Meta<typeof UpdateControls>
export default meta
type Story = StoryObj<typeof meta>
export const Manual: Story = {}
export const Ready: Story = {
  args: { label: 'Restart and install', isAutomatic: true, status: 'Version 0.2.0 is ready.' },
}
export const Busy: Story = {
  args: { isDisabled: true, status: 'Finish recording and uploading first.' },
}
