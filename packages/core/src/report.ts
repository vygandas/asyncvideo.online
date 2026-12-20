import { captureException, init } from '@sentry/node'
const dsn = process.env.SENTRY_DSN
if (dsn)
  init({
    dsn,
    defaultIntegrations: false,
    beforeSend: ({ type, event_id, timestamp, exception, level }) => ({
      type,
      event_id,
      timestamp,
      exception,
      level,
    }),
  })
export const report = (context: string, error: unknown) => {
  const kind = error instanceof Error ? error.name : 'Unknown'
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : ''
  const category = /^[A-Za-z]{1,32}$/.test(kind) ? kind : 'Error'
  console.error(context, category, /^[A-Z0-9_]{1,30}$/.test(code) ? code : '')
  if (!dsn) return
  const sanitized = new Error(context)
  sanitized.name = category
  captureException(sanitized)
}
