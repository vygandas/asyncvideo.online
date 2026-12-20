import { type Connection } from '@asyncvideo/api-client/connection.interface'
import { desktop } from '@asyncvideo/api-client/desktop'
import { api, message } from '@asyncvideo/api-client'

import { readSession } from '@asyncvideo/api-client/session'
import { type User } from '@asyncvideo/contracts/user.model'
import { useEffect, useState } from 'react'
import { Library } from './library.container'
import { recordingScope } from './recording-scope.util'
import { SignIn } from './sign-in.container'
import { dashboardApi } from './state/dashboard.api'
import { store } from './state/dashboard.store'
import { disconnect, watchChanges } from './state/socket.middleware'

const recoveryKey = 'desktop-recovery-scope'
const App = () => {
  const { data: brand = { name: 'Asyncvideo', logo: '', source: '' } } = dashboardApi.useBrandQuery(
    undefined,
    { skip: !!desktop },
  )
  const [connection, setConnection] = useState<Connection>({
    server: location.origin,
    isPersistent: true,
    isWhisperAvailable: false,
  })
  const [user, setUser] = useState<User>()
  const [isLoading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const acceptSession = ({ connection, user }: Awaited<ReturnType<typeof readSession>>) => {
    if (connection) setConnection(connection)
    if (desktop && connection && user)
      localStorage.setItem(recoveryKey, recordingScope(connection.server, user.id))
    setUser(user ?? undefined)
  }
  useEffect(() => {
    void readSession()
      .then(acceptSession)
      .catch((e) => {
        if (desktop && (e.status === 401 || e.status === 403)) localStorage.removeItem(recoveryKey)
        if (desktop || e.status !== 401) setError(message(e))
      })
      .finally(() => setLoading(false))
  }, [])
  useEffect(() => {
    if (!user) return
    store.dispatch(watchChanges(connection.server))
    return () => {
      store.dispatch(disconnect())
    }
  }, [user, connection.server])
  const logout = async () => {
    if (desktop) await desktop.disconnect()
    if (desktop) localStorage.removeItem(recoveryKey)
    if (!desktop) await api('/logout', 'POST')
    setError('')
    setUser(undefined)
  }
  if (isLoading) return null
  return user ? (
    <Library
      key={user.id}
      user={user}
      brand={brand}
      setBrand={() => store.dispatch(dashboardApi.util.invalidateTags(['Brand']))}
      connection={connection}
      logout={logout}
    />
  ) : (
    <SignIn
      done={() => readSession().then(acceptSession)}
      brand={brand}
      error={error}
      recoveryScope={desktop ? localStorage.getItem(recoveryKey) : undefined}
    />
  )
}
export default App
