import { Keyboard, RotateCcw, X } from 'lucide-react'
import type { KeyboardEvent } from 'react'
interface ShortcutProps {
  label: string
  onKey: (event: KeyboardEvent<HTMLInputElement>) => void
  onReset: () => void
  onClear: () => void
}
export const Shortcut = ({ label, onKey, onClear, onReset }: ShortcutProps) => (
  <div className="shortcut-field">
    <label htmlFor="launcher">Show recorder</label>
    <div className="shortcut-row row">
      <div className="shortcut-input-wrapper grow">
        <Keyboard />
        <input
          id="launcher"
          className="shortcut-input"
          aria-describedby="shortcut-help"
          readOnly
          value={label}
          placeholder="Shortcut off"
          onKeyDown={onKey}
        />
      </div>
      <button
        className="shortcut-clear-button icon"
        type="button"
        aria-label="Disable shortcut"
        title="Disable shortcut"
        onClick={onClear}
      >
        <X />
      </button>
      <button
        className="shortcut-reset-button icon"
        type="button"
        aria-label="Use default shortcut"
        title="Use default shortcut"
        onClick={onReset}
      >
        <RotateCcw />
      </button>
    </div>
    <small id="shortcut-help">Click the field and press a key combination.</small>
  </div>
)
