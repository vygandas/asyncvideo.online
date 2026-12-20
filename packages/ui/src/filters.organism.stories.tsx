import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { Filters } from './filters.organism'
const meta = {
  component: Filters,
  title: 'organism/Filters',
  args: {
    onSearch: fn(),
    onSort: fn(),
    onGrid: fn(),
    sort: 'Newest',
    search: '',
    isGrid: true,
    isCompact: false,
  },
} satisfies Meta<typeof Filters>
export default meta
type Story = StoryObj<typeof meta>
export const Grid: Story = {}
export const Compact: Story = { args: { isCompact: true, search: 'Launch' } }
