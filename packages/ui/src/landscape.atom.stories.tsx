import type { Meta, StoryObj } from '@storybook/react-vite'

import { Landscape } from './landscape.atom'
const meta = {
  component: Landscape,
  title: 'atom/Landscape',
  decorators: [
    (Story) => (
      <div style={{ display: 'grid', height: 600 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Landscape>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = { args: {} }
