import type { Meta, StoryObj } from '@storybook/react-vite'

import { Logo } from './logo.atom'
const meta = { component: Logo, title: 'atom/Logo' } satisfies Meta<typeof Logo>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = { args: {} }
export const Custom: Story = { args: { brand: { name: 'Northwind', logo: '', source: '' } } }
