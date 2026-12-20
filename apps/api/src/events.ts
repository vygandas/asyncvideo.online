import { db } from '@asyncvideo/core'
import { digest, secret } from '@asyncvideo/core/password'
import { Controller, Post, Req } from '@nestjs/common'

import type { Request } from 'express'
import type { Server } from 'node:http'
import { WebSocketServer, type WebSocket } from 'ws'
import { z } from 'zod'
import { identify, origin } from './auth.ts'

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
type Audience = { id: string; admin: boolean }
const update = z.object({
  schema: z.string(),
  tag: z.enum(['Videos', 'Users', 'Keys', 'Brand']),
  owner: z.uuid().nullable(),
})
const authenticate = async (socket: WebSocket, ticket: string) => {
  const {
    rows: [user],
  } = await db.query<Audience>(
    `DELETE FROM socket_tickets t USING users u
 WHERE t.owner=u.id AND NOT u.disabled AND t.expires>now() AND t.digest=$1 RETURNING u.id,u.admin`,
    [digest(ticket)],
  )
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
    console.error('Realtime database connection interrupted', error.message)
    client.release(true)
    for (const socket of clients.keys()) socket.close(1012)
    setTimeout(connect, 2000)
  })
  const {
    rows: [{ schema }],
  } = await client.query('SELECT current_schema() AS schema')
  client.on('notification', (event) => {
    const parsed = update.safeParse(JSON.parse(event.payload || 'null'))
    if (!parsed.success || parsed.data.schema !== schema) return
    const { tag, owner } = parsed.data
    for (const [socket, user] of clients) {
      if (tag === 'Brand' || user.id === owner || (user.admin && ['Keys', 'Users'].includes(tag)))
        socket.send(JSON.stringify([tag]))
    }
  })
  await client.query('LISTEN asyncvideo_change')
}
const connect = () =>
  void listen().catch((error) => {
    console.error(error)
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
        console.error(error)
        socket.close(1011)
      })
    })
    socket.on('error', (error) => console.error(error.message))
    socket.once('close', () => {
      clearTimeout(timeout)
      clearTimeout(renewal)
      clients.delete(socket)
    })
  })
  connect()
}
