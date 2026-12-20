import { report } from '@asyncvideo/core/report'
import { db } from '@asyncvideo/core'
import { digest, secret } from '@asyncvideo/core/password'
import { Controller, Post, Req } from '@nestjs/common'

import type { Request } from 'express'
import type { Server } from 'node:http'
import { WebSocketServer, type WebSocket } from 'ws'
import { z } from 'zod'
import { identify, origin } from './auth.service.ts'

import { queryText } from '@asyncvideo/core/query'
const redeemTicketQuery = queryText(new URL('./sql/redeem-ticket.sql', import.meta.url))
@Controller('api')
export class Events {
  @Post('events')
  async issue(@Req() req: Request) {
    const user = await identify(req)
    const ticket = secret()
    await db.query('INSERT INTO socket_tickets(digest,owner) VALUES($1,$2)', [digest(ticket), user.id])
    return { ticket }
  }
}
type Audience = { id: string; isAdmin: boolean }
const update = z
  .string()
  .transform((text, ctx): unknown => {
    try {
      return JSON.parse(text)
    } catch (error) {
      report('Malformed notification', error)
      ctx.addIssue({ code: 'custom', message: 'Malformed notification' })
      return z.NEVER
    }
  })
  .pipe(
    z.object({
      schema: z.string(),
      tag: z.enum(['Videos', 'Users', 'Keys', 'Brand']),
      owner: z.uuid().nullable(),
    }),
  )
const authenticate = async (socket: WebSocket, ticket: string) => {
  const {
    rows: [user],
  } = await db.query<Audience>(redeemTicketQuery, [digest(ticket)])
  if (!user) {
    socket.close(1008)
    return
  }
  clients.set(socket, user)
  socket.send(JSON.stringify(['Videos', 'Keys', 'Users', 'Brand']))
}
const clients = new Map<WebSocket, Audience>()
const listen = async () => {
  const client = await db.connect()
  client.once('error', (error) => {
    report('Realtime database connection interrupted', error)
    client.release(true)
    for (const socket of clients.keys()) socket.close(1012)
    setTimeout(connect, 2000)
  })
  const {
    rows: [{ schema }],
  } = await client.query('SELECT current_schema() AS schema')
  client.on('notification', (event) => {
    const parsed = update.safeParse(event.payload)
    if (!parsed.success || parsed.data.schema !== schema) return
    const { tag, owner } = parsed.data
    for (const [socket, user] of clients) {
      if (tag === 'Brand' || user.id === owner || (user.isAdmin && ['Keys', 'Users'].includes(tag)))
        socket.send(JSON.stringify([tag]))
    }
  })
  await client.query('LISTEN asyncvideo_change')
}
const connect = () =>
  void listen().catch((error) => {
    report('Realtime connection failed', error)
    setTimeout(connect, 5000)
  })
export const startEvents = (server: Server) => {
  const sockets = new WebSocketServer({ server, path: '/events', maxPayload: 256 })
  sockets.on('connection', (socket, req) => {
    if (req.headers.origin && !['null', 'file://', origin].includes(req.headers.origin)) {
      socket.close(1008)
      return
    }
    const timeout = setTimeout(() => socket.close(1008), 5000)
    const renewal = setTimeout(() => socket.close(1000), 900000)
    socket.once('message', (message) => {
      clearTimeout(timeout)
      void authenticate(socket, message.toString()).catch((error) => {
        report('Realtime connection failed', error)
        socket.close(1011)
      })
    })
    socket.on('error', (error) => report('WebSocket failure', error))
    socket.once('close', () => {
      clearTimeout(timeout)
      clearTimeout(renewal)
      clients.delete(socket)
    })
  })
  connect()
}
