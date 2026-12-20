import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { Shortcut } from './shortcut.molecule'
const meta = {
  component: Shortcut,
  title: 'molecule/Shortcut',
  args: { onKey: fn(), onReset: fn(), onClear: fn() },
} satisfies Meta<typeof Shortcut>
export default meta
type Story = StoryObj<typeof meta>
export const Assigned: Story = { args: { label: 'Ctrl + Shift + Space' } }
export const Disabled: Story = { args: { label: '' } }
