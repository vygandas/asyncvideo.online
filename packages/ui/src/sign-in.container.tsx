import { api, desktop, message } from '@asyncvideo/api-client'

import type { Brand } from '@asyncvideo/contracts'
import { ArrowRight, Eye, EyeOff, Server } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Landscape } from './landscape.atom'
import { Logo } from './logo.atom'
import { SourceLink } from './source-link.atom'

interface SignInProps {
  brand?: Brand
  done: () => Promise<void>
  error?: string
}
export const SignIn = ({ brand, done, error: initial = '' }: SignInProps) => {
  const [error, setError] = useState(initial)
  const [isVisible, show] = useState(false)
  const [isBusy, setBusy] = useState(false)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    setBusy(true)
    setError('')
    try {
      if (desktop) await desktop.connect(data.server.trim().replace(/\/$/, ''), data.password.trim())
      if (!desktop) await api('/login', 'POST', data)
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
        <Logo brand={brand} />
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
              <input type="url" name="server" placeholder="https://video.example.com" required />
            </label>
          ) : (
            <label>
              Email address
              <input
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
                name="password"
                type={isVisible ? 'text' : 'password'}
                placeholder={desktop ? 'av_…' : 'Enter your password'}
                autoComplete={desktop ? 'off' : 'current-password'}
                required
              />
              <button
                type="button"
                className="icon"
                aria-label={isVisible ? 'Hide password' : 'Show password'}
                onClick={() => show(!isVisible)}
              >
                {isVisible ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary large" disabled={isBusy}>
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
