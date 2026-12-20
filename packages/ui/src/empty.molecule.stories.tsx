import type { Meta, StoryObj } from '@storybook/react-vite'

import { Empty } from './empty.molecule'
const meta = { component: Empty, title: 'molecule/Empty' } satisfies Meta<typeof Empty>
export default meta
type Story = StoryObj<typeof meta>
export const FirstVisit: Story = { args: { isSearch: false } }
export const NoResults: Story = { args: { isSearch: true } }
