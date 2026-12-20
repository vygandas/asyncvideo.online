import type { Meta, StoryObj } from '@storybook/react-vite'
import { SourceLabel } from './source-link.atom'
const meta = { component: SourceLabel, title: 'atom/SourceLabel' } satisfies Meta<typeof SourceLabel>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
