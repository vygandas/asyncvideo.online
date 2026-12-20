import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { DeviceList } from './device-list.organism'
const meta = {
  component: DeviceList,
  title: 'organism/DeviceList',
  args: {
    onRevoke: fn(),
    deviceList: [
      { id: 'device-1', email: 'team@example.org', name: 'Laptop', created: '2026-03-04T10:00:00.000Z' },
    ],
  },
} satisfies Meta<typeof DeviceList>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Empty: Story = { args: { deviceList: [] } }
