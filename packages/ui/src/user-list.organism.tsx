import type { User } from '@asyncvideo/contracts/user.model'
import { Ban, Check } from 'lucide-react'

interface UserListProps {
  userList: User[]
  onToggle: (item: User) => void
}
export const UserList = ({ userList, onToggle }: UserListProps) => (
  <div className="panel user-list">
    {userList.map((member) => (
      <div key={member.id} className="line user-item">
        <span className="avatar">{member.email[0]}</span>
        <div className="grow">
          <strong>{member.email}</strong>
          <small>{member.admin ? 'Administrator' : member.disabled ? 'Disabled' : 'Member'}</small>
        </div>
        {!member.admin && (
          <button className="user-status-button" onClick={() => onToggle(member)}>
            {member.disabled ? (
              <>
                <Check /> Enable
              </>
            ) : (
              <>
                <Ban /> Disable
              </>
            )}
          </button>
        )}
      </div>
    ))}
  </div>
)
