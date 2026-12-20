import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { VideoCard } from './video-card.organism'
const meta = { component: VideoCard, title: 'organism/VideoCard' } satisfies Meta<typeof VideoCard>
export default meta
type Story = StoryObj<typeof meta>
export const Processing: Story = {
  args: {
    video: {
      id: 'demo',
      status: 'processing',
      token: 'demo',
      title: 'New project overview',
      created: '2026-02-01',
      views: 0,
      seconds: 0,
      access: 'private',
      duration: 15,
      size: 1200,
      received: 1200,
      captions: false,
    },
    isCompact: false,
    onCopy: fn(),
    onEdit: fn(),
    onPlay: fn(),
    onRetry: fn(),
  },
}

export const Unfinished: Story = {
  args: {
    ...Processing.args,
    video: { ...Processing.args.video, status: 'uploading' },
    onCancel: fn(),
  },
}
