import { ticketSchema } from '@asyncvideo/contracts/response.schema'
import { api } from '@asyncvideo/api-client'
import { createAction, type Middleware } from '@reduxjs/toolkit'
import { dashboardApi, tagList } from './dashboard.api'

export const watchChanges = createAction<string>('socket/connect')
export const disconnect = createAction('socket/close')

export const socketMiddleware: Middleware = (store) => {
  let close = () => {}
  return (next) => (action) => {
    if (disconnect.match(action)) {
      close()
      store.dispatch(dashboardApi.util.resetApiState())
    }
    if (watchChanges.match(action)) {
      close()
      const endpoint = new URL('/events', action.payload)
      endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:'
      let socket: WebSocket | undefined
      let isClosed = false
      let timer = 0
      const retry = () => {
        if (!isClosed) timer = window.setTimeout(connect, 5000)
      }
      const connect = async () => {
        if (isClosed) return
        if (!navigator.onLine) {
          retry()
          return
        }
        try {
          const { ticket } = ticketSchema.parse(await api('/events', 'POST'))
          if (isClosed) return
          const channel = (socket = new WebSocket(endpoint))
          channel.onopen = () => channel.send(ticket)
          channel.onmessage = (event) => {
            let tagPayload: unknown
            try {
              tagPayload = JSON.parse(event.data)
            } catch (error) {
              console.info(
                'Malformed update. Reconnecting.',
                error instanceof Error ? error.name : 'Invalid message',
              )
              channel.close(4000)
              return
            }
            if (!Array.isArray(tagPayload) || isClosed) return
            store.dispatch(
              dashboardApi.util.invalidateTags(tagList.filter((tag) => tagPayload.includes(tag))),
            )
          }
          channel.onclose = retry
        } catch (error) {
          console.info('Updates disconnected. Reconnecting.', error)
          retry()
        }
      }
      close = () => {
        isClosed = true
        clearTimeout(timer)
        socket?.close()
      }
      void connect()
    }
    return next(action)
  }
}
