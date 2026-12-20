import type { Brand } from '@asyncvideo/contracts/brand.model'
import type { User } from '@asyncvideo/contracts/user.model'
import { BarChart3, Clapperboard, KeyRound, LogOut, Palette, Users } from 'lucide-react'
import { Logo } from './logo.atom'
import { SourceLink } from './source-link.container'
interface SidebarProps {
  page: string
  brand: Brand
  user: User
  onNavigate: (page: string) => void
  onLogout: () => void
}
export const Sidebar = ({ page, brand, user, onNavigate, onLogout }: SidebarProps) => {
  const navigationList = [
    ['My videos', Clapperboard],
    ['Analytics', BarChart3],
    ['API keys', KeyRound],
    ...(user.admin
      ? ([
          ['Users', Users],
          ['Branding', Palette],
        ] as const)
      : []),
  ] as const
  return (
    <aside>
      <Logo />
      <nav>
        {navigationList.map(([title, Icon], index) => (
          <div key={title}>
            {index === 0 && <small>Workspace</small>}
            {index === 2 && <small>Settings</small>}
            <button
              className={'workspace-nav-button ' + (page === title ? 'active' : '')}
              onClick={() => {
                onNavigate(title)
              }}
            >
              <Icon />
              {title}
            </button>
          </div>
        ))}
      </nav>
      <div className="foot">
        <SourceLink brand={brand} />
        <div className="account row">
          <span className="avatar">{user.email[0]}</span>
          <div className="grow">
            <strong title={user.email}>{user.email}</strong>
            <small>{user.admin ? 'Administrator' : 'Member'}</small>
          </div>
          <button
            className="sign-out-button icon"
            title="Sign out"
            aria-label="Sign out"
            onClick={onLogout}
          >
            <LogOut />
          </button>
        </div>
      </div>
    </aside>
  )
}
