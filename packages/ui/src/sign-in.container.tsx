import { desktop } from '@asyncvideo/api-client/desktop'
import { api, message } from '@asyncvideo/api-client'

import type { Brand } from '@asyncvideo/contracts/brand.model'
import { ArrowRight, Eye, EyeOff, Server } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Landscape } from './landscape.atom'
import { RecorderPreferences } from './preferences.container'
import { Recovery } from './recovery.container'
import { Logo } from './logo.atom'
import { SourceLink } from './source-link.container'

interface SignInProps {
  recoveryScope?: string | null
  brand?: Brand
  done: () => Promise<void>
  error?: string
}
export const SignIn = ({ brand, done, recoveryScope, error: initial = '' }: SignInProps) => {
  const [error, setError] = useState(initial)
  const [isVisible, show] = useState(false)
  const [isBusy, setBusy] = useState(false)
  useEffect(() => {
    void desktop?.updateBusy(isBusy).catch(() => setError('Could not update recorder activity.'))
  }, [isBusy])
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      if (desktop)
        await desktop.connect(
          String(data.get('server')).trim().replace(/\/$/, ''),
          String(data.get('password')).trim(),
        )
      if (!desktop) await api('/login', 'POST', Object.fromEntries(data))
      await done()
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className={'signin ' + (desktop ? 'device' : '')}>
      <div className="signLeft">
        <div className="row spread">
          <Logo brand={brand} />
          {desktop && <RecorderPreferences />}
        </div>
        {recoveryScope && <Recovery key={recoveryScope} scope={recoveryScope} isOffline />}
        <form onSubmit={submit} className="signForm stack">
          <div>
            <h1>{desktop ? 'Connect your server' : 'Welcome back'}</h1>
            <p>
              {desktop
                ? 'Use a device key from your workspace’s API keys page.'
                : 'Sign in to your video workspace.'}
            </p>
          </div>
          {desktop ? (
            <label>
              Server URL
              <input
                className="server-url-input"
                type="url"
                name="server"
                placeholder="https://video.example.com"
                required
              />
            </label>
          ) : (
            <label>
              Email address
              <input
                className="sign-in-email-input"
                name="email"
                placeholder="you@company.com"
                type="email"
                autoComplete="email"
                required
              />
            </label>
          )}
          <label>
            {desktop ? 'API key' : 'Password'}
            <div className="pass">
              <input
                className="sign-in-secret-input"
                name="password"
                type={isVisible ? 'text' : 'password'}
                placeholder={desktop ? 'av_…' : 'Enter your password'}
                autoComplete={desktop ? 'off' : 'current-password'}
                required
              />
              <button
                type="button"
                className="secret-visibility-button icon"
                aria-label={isVisible ? 'Hide password' : 'Show password'}
                onClick={() => show(!isVisible)}
              >
                {isVisible ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="sign-in-button primary large" disabled={isBusy}>
            {isBusy ? 'Connecting…' : desktop ? 'Connect' : 'Sign in'}
            <ArrowRight />
          </button>
        </form>
        <footer>
          <span className="row">
            <Server />
            Self-hosted · Asyncvideo
          </span>
          <SourceLink brand={brand} />
        </footer>
      </div>
      {!desktop && <Landscape />}
    </div>
  )
}
