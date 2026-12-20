import type { Meta, StoryObj } from '@storybook/react-vite'

import { SourceLink } from './source-link.atom'
const meta = { component: SourceLink, title: 'atom/SourceLink' } satisfies Meta<typeof SourceLink>
export default meta
type Story = StoryObj<typeof meta>
export const Visible: Story = {
  args: { brand: { name: 'Northwind', logo: '', source: 'https://example.org/source' } },
}
