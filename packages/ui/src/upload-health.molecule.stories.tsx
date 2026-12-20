import type { Meta, StoryObj } from '@storybook/react-vite'
import { UploadHealth } from './upload-health.molecule'

const meta = {
  title: 'molecule/UploadHealth',
  component: UploadHealth,
  args: { storage: '12.4 GiB of 20.0 GiB free · 2.0 GiB per file' },
} satisfies Meta<typeof UploadHealth>
export default meta
type Story = StoryObj<typeof meta>
export const Available: Story = {}
export const Recording: Story = {
  args: {
    recorded: '3.2 GiB total · 1.8 GiB largest file',
    warning: 'A file is close to the upload limit. Stop soon and start a new recording.',
  },
}
export const Delayed: Story = {
  args: {
    queue: '2 processing or waiting · oldest 04:32',
    stall:
      'Processing delayed. Last worker check-in 04:46 ago. Ask an admin to check the worker. No need to upload again.',
  },
}
