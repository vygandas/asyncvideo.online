import type { Connection } from '@asyncvideo/api-client/connection.interface'
import { desktop } from '@asyncvideo/api-client/desktop'
import { message } from '@asyncvideo/api-client'
import { ExternalLink, Film, LogOut, MonitorPlay } from 'lucide-react'
import { Logo } from './logo.atom'
import { RecorderPreferences } from './preferences.container'

interface DesktopHeaderProps {
  connection: Connection
  email: string
  isBusy: boolean
  isRecorderOpen: boolean
  onChange: (isRecorderOpen: boolean) => void
  onLogout: () => void
  notify: (text: string) => void
}
export const DesktopHeader = ({
  connection,
  email,
  isBusy,
  isRecorderOpen,
  onChange,
  onLogout,
  notify,
}: DesktopHeaderProps) => (
  <>
    <header className="row spread">
      <Logo />
      <div className="row">
        <RecorderPreferences isBusy={isBusy} />
        <button
          aria-label="Open workspace"
          title={connection.server}
          className="open-workspace-button icon"
          onClick={() => desktop?.open('/').catch((error) => notify(message(error)))}
        >
          <ExternalLink />
        </button>
        <button
          className="recorder-disconnect-button icon"
          aria-label="Disconnect"
          disabled={isBusy}
          onClick={onLogout}
        >
          <LogOut />
        </button>
      </div>
    </header>{' '}
    <small className="server">
      {email} · {connection.server}
    </small>
    {!connection.isPersistent && (
      <small>Keyring unavailable. The key is kept for this session only.</small>
    )}
    <div className="switch">
      <button
        disabled={isBusy}
        className={'recorder-tab-button ' + (isRecorderOpen ? 'selected' : '')}
        onClick={() => onChange(true)}
      >
        <MonitorPlay />
        Recorder
      </button>
      <button
        disabled={isBusy}
        className={'library-tab-button ' + (!isRecorderOpen ? 'selected' : '')}
        onClick={() => onChange(false)}
      >
        <Film />
        My videos
      </button>
    </div>
  </>
)
