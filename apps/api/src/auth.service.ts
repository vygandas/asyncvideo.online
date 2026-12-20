import { db } from '@asyncvideo/core'
import { digest, hashPassword } from '@asyncvideo/core/password'
import { ForbiddenException, UnauthorizedException } from '@nestjs/common'
import type { User } from '@asyncvideo/contracts/user.model'
import { account } from '@asyncvideo/contracts/schemas'
import type { Request } from 'express'
import { queryText } from '@asyncvideo/core/query'
const identifyQuery = queryText(new URL('./sql/identify.sql', import.meta.url))
export const origin = new URL(
  process.env.PUBLIC_URL ||
    (process.env.RAILWAY_PUBLIC_DOMAIN
      ? 'https://' + process.env.RAILWAY_PUBLIC_DOMAIN
      : 'http://localhost:3080'),
).origin
export const cookieOpts = {
  httpOnly: true,
  secure: origin.startsWith('https:'),
  sameSite: 'lax' as const,
  path: '/',
}
export const cookie = (req: Request, key: string) => {
  return (
    req.headers.cookie
      ?.split(/;\s*/)
      .find((pair) => pair.startsWith(key + '='))
      ?.slice(key.length + 1) || ''
  )
}

export const bootstrap = async () => {
  const present = await db.query('SELECT 1 FROM users WHERE admin LIMIT 1')
  if (present.rowCount) return
  const user = account.safeParse({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  })
  if (!user.success)
    throw new Error('First start requires ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters).')
  await db.query('INSERT INTO users(email,password,admin) VALUES ($1,$2,true) ON CONFLICT DO NOTHING', [
    user.data.email,
    await hashPassword(user.data.password),
  ])
}

export const identify = async (
  req: Request,
  mode: 'device' | 'browser' | 'admin' = 'device',
): Promise<User> => {
  const bearer = req.headers.authorization?.match(/^Bearer (av_[\w-]+)$/)?.[1]
  const token = bearer || cookie(req, 'session')
  if (!token) throw new UnauthorizedException('Sign in to continue')
  const {
    rows: [user],
  } = await db.query<User>(identifyQuery, [digest(token), Boolean(bearer)])
  if (!user) throw new UnauthorizedException('Your session or device key has expired or been revoked')
  if ((mode !== 'device' && bearer) || (mode === 'admin' && !user.admin)) throw new ForbiddenException()
  return user
}
