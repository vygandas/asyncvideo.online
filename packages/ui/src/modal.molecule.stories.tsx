import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { Modal } from './modal.molecule'
const meta = { component: Modal, title: 'molecule/Modal' } satisfies Meta<typeof Modal>
export default meta
type Story = StoryObj<typeof meta>
export const Standard: Story = {
  args: { title: 'Video settings', children: 'Manage access for this video.', close: fn() },
}
