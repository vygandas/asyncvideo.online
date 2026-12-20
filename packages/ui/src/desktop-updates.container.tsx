import { desktop } from '@asyncvideo/api-client/desktop'
import type { UpdateStatus } from '@asyncvideo/api-client/update-status.interface'
import { UpdateControls } from './update-controls.molecule'

interface UpdateProps {
  state: UpdateStatus
  version: string
  isAutomatic: boolean
  onChange: (isAutomatic: boolean) => void
  onError: (message: string) => void
}
export const DesktopUpdates = ({ state, version, isAutomatic, onChange, onError }: UpdateProps) => {
  const { phase, isBusy } = state
  const label = {
    idle: 'Check for updates',
    checking: 'Checking…',
    available: 'Download ' + state.version,
    current: 'Check again',
    downloading: 'Downloading…',
    ready: 'Restart and install',
    installing: 'Restarting…',
    failed: 'Try again',
  }[phase]
  const status = {
    idle: 'You choose when to download and install.',
    checking: 'Checking for a signed release.',
    available: 'Version ' + state.version + ' is available.',
    current: 'You have the latest release.',
    downloading: 'Verifying the download before installation.',
    ready: 'Version ' + state.version + ' is ready.',
    installing: 'Installing version ' + state.version + '.',
    failed: 'Could not verify or install the update. Try again later.',
  }[phase]
  const action = phase === 'available' ? 'download' : phase === 'ready' ? 'install' : 'check'
  return (
    <UpdateControls
      version={version}
      isAutomatic={isAutomatic}
      label={label}
      status={isBusy ? 'Finish recording and uploading first.' : status}
      isDisabled={isBusy || ['checking', 'downloading', 'installing'].includes(phase)}
      onChange={onChange}
      onAction={() =>
        void desktop?.update(action).catch(() => onError('Update unavailable. Try again when idle.'))
      }
    />
  )
}
