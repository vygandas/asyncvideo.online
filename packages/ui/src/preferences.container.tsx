import { desktop } from '@asyncvideo/api-client/desktop'
import type { Preferences } from '@asyncvideo/api-client/preferences.interface'
import type { UpdateStatus } from '@asyncvideo/api-client/update-status.interface'
import { DesktopUpdates } from './desktop-updates.container'
import { Settings2 } from 'lucide-react'
import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Shortcut } from './shortcut.molecule'
import { readShortcut, formatShortcut } from './shortcut.util'
import { Modal } from './modal.molecule'

interface PreferencesProps {
  isBusy?: boolean
}
export const RecorderPreferences = ({ isBusy = false }: PreferencesProps) => {
  const [saved, setSaved] = useState<Preferences>()
  const [draft, setDraft] = useState<Preferences>()
  const [error, setError] = useState('')
  const [isSaving, setSaving] = useState(false)
  const [updates, setUpdates] = useState<UpdateStatus | null>(null)
  useEffect(() => {
    void desktop
      ?.update('status')
      .then(setUpdates)
      .catch(() => setError('Could not check update settings.'))
    void desktop
      ?.preferences()
      .then(setSaved)
      .catch(() => setError('Could not read recorder settings.'))
    return desktop?.onUpdate(setUpdates)
  }, [])
  if (!desktop) return null
  const isUnavailable = Boolean(saved?.shortcut && !saved.isShortcutActive)
  const change = (shortcut: string) => {
    setError('')
    if (draft) setDraft({ ...draft, shortcut })
  }
  const capture = (event: KeyboardEvent<HTMLInputElement>) => {
    if (['Tab', 'Escape'].includes(event.key)) return
    event.preventDefault()
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(event.key)) return
    if (event.key === 'Backspace') return change('')
    const shortcut = readShortcut(event)
    if (!shortcut)
      return setError('Use Ctrl, Command or Alt with a letter, digit, space or function key.')
    change(shortcut)
  }
  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!draft || !desktop) return
    setSaving(true)
    try {
      setSaved(await desktop.configure(draft.shortcut, draft.isTrayEnabled, draft.isAutomatic))
      setDraft(undefined)
      setError('')
    } catch (reason) {
      setError(
        reason instanceof Error && /shortcut|combination/i.test(reason.message)
          ? 'Shortcut unavailable. Try another combination.'
          : 'Could not save your settings.',
      )
    } finally {
      setSaving(false)
    }
  }
  return (
    <>
      <button
        type="button"
        className="preferences-button icon"
        disabled={isBusy || !saved}
        aria-label="Preferences"
        title={
          saved?.isShortcutActive ? 'Show recorder · ' + formatShortcut(saved.shortcut) : 'Preferences'
        }
        onClick={() => setDraft(saved)}
      >
        <Settings2 />
        {(isUnavailable || error || updates?.phase === 'available' || updates?.phase === 'ready') && (
          <span className="preferences-warning" />
        )}
      </button>
      {draft && (
        <Modal
          title="Preferences"
          isBusy={isSaving || updates?.phase === 'installing'}
          close={() => {
            setDraft(undefined)
            setError('')
          }}
        >
          <form className="stack preferences-form" onSubmit={save}>
            <Shortcut
              label={formatShortcut(draft.shortcut)}
              onKey={capture}
              onClear={() => change('')}
              onReset={() => change(draft.defaultShortcut)}
            />
            <div className="preferences-tray">
              <label className="check">
                <input
                  className="tray-input"
                  type="checkbox"
                  checked={draft.isTrayEnabled && draft.isTrayAvailable}
                  disabled={!draft.isTrayAvailable}
                  onChange={(event) => setDraft({ ...draft, isTrayEnabled: event.target.checked })}
                />
                Keep running in the system tray
              </label>
              <small>
                {draft.isTrayAvailable
                  ? 'When enabled, closing hides the window. Reopen from the tray, your shortcut or the app launcher.'
                  : 'The tray is unavailable on this desktop.'}
              </small>
            </div>
            <div className="preferences-keys">
              <small>During recording</small>
              <div className="row spread">
                Pause or resume <kbd>{formatShortcut('CommandOrControl+Shift+P')}</kbd>
              </div>
              <div className="row spread">
                Stop and share <kbd>{formatShortcut('CommandOrControl+Shift+S')}</kbd>
              </div>
            </div>
            {updates && (
              <DesktopUpdates
                state={updates}
                version={draft.version}
                isAutomatic={draft.isAutomatic}
                onChange={(isAutomatic) => setDraft({ ...draft, isAutomatic })}
                onError={setError}
              />
            )}
            {error ? (
              <p role="alert">{error}</p>
            ) : (
              isUnavailable &&
              draft.shortcut === saved?.shortcut && (
                <p role="alert">This shortcut is unavailable on your desktop.</p>
              )
            )}
            <button
              className="preferences-save-button primary"
              disabled={isSaving || updates?.phase === 'installing'}
            >
              Save settings
            </button>
          </form>
        </Modal>
      )}
    </>
  )
}
