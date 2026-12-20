import { api, desktop, message, type Connection } from '@asyncvideo/api-client'

import type { User } from '@asyncvideo/contracts'
import { useEffect, useState } from 'react'
import { Library } from './library.container'
import { SignIn } from './sign-in.container'
import { dashboardApi } from './state/dashboard.api'
import { store } from './state/dashboard.store'
import { disconnect, watchChanges } from './state/socket.middleware'

const App = () => {
  const { data: brand = { name: 'Asyncvideo', logo: '', source: '' } } = dashboardApi.useBrandQuery(
    undefined,
    { skip: !!desktop },
  )
  const [connection, setConnection] = useState<Connection>({
    server: location.origin,
    persistent: true,
    whisper: false,
  })
  const [user, setUser] = useState<User>()
  const [isLoading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = async () => {
    if (desktop) {
      const state = await desktop.state()
      setConnection(state)
      if (!state.server) return
    }
    const current = desktop
      ? await api<User>('/me')
      : (await api<{ user: User | null }>('/session')).user
    setUser(current ?? undefined)
  }
  useEffect(() => {
    void load()
      .catch((e) => {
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
    <SignIn done={load} brand={brand} error={error} />
  )
}
export default App
