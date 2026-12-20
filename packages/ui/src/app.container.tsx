import { type Connection } from '@asyncvideo/api-client/connection.interface'
import { desktop } from '@asyncvideo/api-client/desktop'
import { api, message } from '@asyncvideo/api-client'

import { readSession } from '@asyncvideo/api-client/session'
import { type User } from '@asyncvideo/contracts/user.model'
import { lazy, Suspense, useEffect, useState } from 'react'
import { recordingScope } from './recording-scope.util'
import { Recovery } from './recovery.container'
import { SignIn } from './sign-in.container'
import { dashboardApi } from './state/dashboard.api'
import { store } from './state/dashboard.store'
import { disconnect, watchChanges } from './state/socket.middleware'

const recoveryKey = 'desktop-recovery-scope'
const Library = lazy(async () => ({ default: (await import('./library.container')).Library }))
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
  const [isSlow, setSlow] = useState(false)
  const [recoveryScope, setRecoveryScope] = useState<string>()
  const [error, setError] = useState('')
  const forgetRecovery = () => {
    localStorage.removeItem(recoveryKey)
    setRecoveryScope(undefined)
  }
  const acceptSession = ({ connection, user }: Awaited<ReturnType<typeof readSession>>) => {
    if (connection) setConnection(connection)
    if (desktop && connection && user)
      localStorage.setItem(recoveryKey, recordingScope(connection.server, user.id))
    setUser(user ?? undefined)
  }
  useEffect(() => {
    const restore = async () => {
      const saved = desktop && localStorage.getItem(recoveryKey)
      if (desktop && saved) {
        const { server } = await desktop.state()
        const isCurrent = !server || saved.startsWith(server + '#')
        if (isCurrent) setRecoveryScope(saved)
        if (!isCurrent) forgetRecovery()
      }
      acceptSession(await readSession())
    }
    const timer = window.setTimeout(() => setSlow(true), 2500)
    void restore()
      .catch((e) => {
        if (desktop && (e.status === 401 || e.status === 403)) forgetRecovery()
        if (desktop || e.status !== 401) setError(message(e))
      })
      .finally(() => {
        clearTimeout(timer)
        setLoading(false)
      })
    return () => clearTimeout(timer)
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
    if (desktop) forgetRecovery()
    if (!desktop) await api('/logout', 'POST')
    setError('')
    setUser(undefined)
  }
  const reconnect = async () => {
    if (desktop) forgetRecovery()
    acceptSession(await readSession())
  }
  if (isLoading && isSlow && recoveryScope)
    return (
      <main className="desktop">
        <p role="status">Connecting to your server…</p>
        <Recovery key={recoveryScope} scope={recoveryScope} isOffline />
      </main>
    )
  if (isLoading) return null
  return user ? (
    <Suspense fallback={<p role="status">Opening your library…</p>}>
      <Library
        key={user.id}
        user={user}
        brand={brand}
        setBrand={() => store.dispatch(dashboardApi.util.invalidateTags(['Brand']))}
        connection={connection}
        logout={logout}
      />
    </Suspense>
  ) : (
    <SignIn done={reconnect} brand={brand} error={error} recoveryScope={recoveryScope} />
  )
}
export default App
