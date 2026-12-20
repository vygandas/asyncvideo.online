import { api, copy, message } from '@asyncvideo/api-client'
import { date } from '@asyncvideo/api-client/format'
import type { Device, User } from '@asyncvideo/contracts'
import { Ban, Check, Copy, KeyRound, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Modal } from './modal.molecule'
import { dashboardApi } from './state/dashboard.api'

interface AdminProps {
  page: string
  user: User
  notify: (value: string) => void
}
export const Admin = ({ page, user, notify }: AdminProps) => {
  const isKeyPage = page === 'API keys'
  const { data: userList = [user], refetch: loadUsers } = dashboardApi.useUsersQuery(undefined, {
    skip: !user.admin,
  })
  const { data: deviceList = [], refetch: loadDevices } = dashboardApi.useDevicesQuery(undefined, {
    skip: !isKeyPage,
  })
  const [isOpen, setShow] = useState(false)
  const [secret, setSecret] = useState('')
  const [error, setError] = useState('')
  const load = async () => {
    if (user.admin) await loadUsers()
    if (isKeyPage) await loadDevices()
  }
  const close = () => {
    setShow(false)
    setSecret('')
    setError('')
  }
  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    try {
      if (isKeyPage) setSecret((await api<{ key: string }>('/keys', 'POST', data)).key)
      if (!isKeyPage) {
        await api('/users', 'POST', data)
        close()
        notify('User created')
      }
      await load()
    } catch (e) {
      setError(message(e))
    }
  }
  const toggle = async (member: User) => {
    if (
      !member.disabled &&
      !confirm('Disable this user, revoke their credentials and hide their shared videos?')
    )
      return
    try {
      await api('/users/' + member.id, 'PATCH', { disabled: !member.disabled })
      await load()
    } catch (e) {
      notify(message(e))
    }
  }
  const revoke = async (device: Device) => {
    if (!confirm('Revoke access for ' + device.name + '?')) return
    try {
      await api('/keys/' + device.id, 'DELETE')
      await load()
    } catch (e) {
      notify(message(e))
    }
  }
  return (
    <>
      <div className="toolbar row spread">
        <p>
          {isKeyPage
            ? 'Connect a recorder using a separate key for each device.'
            : 'Manage who can record and share videos.'}
        </p>
        <button className="primary" onClick={() => setShow(true)}>
          <Plus />
          {isKeyPage ? 'Create API key' : 'Add user'}
        </button>
      </div>
      <div className="panel">
        {isKeyPage ? (
          deviceList.length ? (
            deviceList.map((device) => (
              <div className="line" key={device.id}>
                <KeyRound />
                <div className="grow">
                  <strong>{device.name}</strong>
                  <small>
                    {device.email} · {date(device.created)}
                  </small>
                </div>
                <button onClick={() => revoke(device)}>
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
          )
        ) : (
          userList.map((member) => (
            <div key={member.id} className="line">
              <span className="avatar">{member.email[0]}</span>
              <div className="grow">
                <strong>{member.email}</strong>
                <small>{member.admin ? 'Administrator' : member.disabled ? 'Disabled' : 'Member'}</small>
              </div>
              {!member.admin && (
                <button onClick={() => toggle(member)}>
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
          ))
        )}
      </div>
      {isOpen && (
        <Modal title={isKeyPage ? 'Create API key' : 'Add user'} close={close}>
          {secret ? (
            <div className="stack">
              <p>Save this key now. You won’t see it again.</p>
              <label>
                Server URL
                <input value={location.origin} readOnly />
              </label>
              <label>
                API key
                <input value={secret} readOnly onFocus={(e) => e.target.select()} />
              </label>
              <button
                className="primary"
                onClick={() =>
                  void copy(secret)
                    .then(() => {
                      close()
                      notify('API key copied')
                    })
                    .catch(() => setError('Select the key and copy it manually.'))
                }
              >
                <Copy /> Copy key
              </button>
              {error && <p role="alert">{error}</p>}
            </div>
          ) : (
            <form className="stack" onSubmit={add}>
              {isKeyPage ? (
                <>
                  <label>
                    Owner
                    <select name="owner" defaultValue={user.id}>
                      {userList
                        .filter((u) => !u.disabled)
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.email}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Device name
                    <input name="name" required maxLength={150} placeholder="Work laptop" />
                  </label>
                </>
              ) : (
                <>
                  <label>
                    Email address
                    <input name="email" type="email" required />
                  </label>
                  <label>
                    Password
                    <input
                      name="password"
                      type="password"
                      minLength={12}
                      maxLength={256}
                      placeholder="At least 12 characters"
                      autoComplete="new-password"
                      required
                    />
                  </label>
                </>
              )}
              {error && <p role="alert">{error}</p>}
              <button className="primary">{isKeyPage ? 'Create key' : 'Create user'}</button>
            </form>
          )}
        </Modal>
      )}
    </>
  )
}
