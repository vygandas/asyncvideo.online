import type { Device } from '@asyncvideo/contracts/device.model'
import { KeyRound, Trash2 } from 'lucide-react'
import { date } from '@asyncvideo/api-client/format'
interface DeviceListProps {
  deviceList: Device[]
  onRevoke: (item: Device) => void
}
export const DeviceList = ({ deviceList, onRevoke }: DeviceListProps) => (
  <div className="panel device-list">
    {deviceList.length ? (
      deviceList.map((device) => (
        <div className="line device-item" key={device.id}>
          <KeyRound />
          <div className="grow">
            <strong>{device.name}</strong>
            <small>
              {device.email} · {date(device.created)}
            </small>
          </div>
          <button className="key-revoke-button" onClick={() => onRevoke(device)}>
            <Trash2 />
            Revoke
          </button>
        </div>
      ))
    ) : (
      <div className="blank">
        <KeyRound />
        <h3>No device keys yet</h3>
      </div>
    )}
  </div>
)
