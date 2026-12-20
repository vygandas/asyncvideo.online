interface UpdateControlsProps {
  version: string
  label: string
  status: string
  isDisabled: boolean
  isAutomatic: boolean
  onChange: (isAutomatic: boolean) => void
  onAction: () => void
}
export const UpdateControls = ({
  version,
  label,
  status,
  isDisabled,
  isAutomatic,
  onChange,
  onAction,
}: UpdateControlsProps) => (
  <div className="preferences-keys desktop-updates">
    <div className="row spread">
      <small>Asyncvideo {version}</small>
      <button
        type="button"
        className="desktop-update-button text"
        disabled={isDisabled}
        onClick={onAction}
      >
        {label}
      </button>
    </div>
    <label className="check">
      <input
        type="checkbox"
        className="automatic-updates-input"
        checked={isAutomatic}
        onChange={(event) => onChange(event.target.checked)}
      />
      Automatically check GitHub for updates
    </label>
    <small role="status">{status}</small>
  </div>
)
