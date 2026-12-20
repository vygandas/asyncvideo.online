import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { UserList } from './user-list.organism'
const meta = {
  component: UserList,
  title: 'organism/UserList',
  args: {
    onToggle: fn(),
    userList: [{ id: 'member-1', email: 'team@example.org', admin: false, disabled: false }],
  },
} satisfies Meta<typeof UserList>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Disabled: Story = { args: { userList: [{ ...meta.args.userList[0], disabled: true }] } }
