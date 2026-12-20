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
          const { ticket } = await api<{ ticket: string }>('/events', 'POST')
          if (isClosed) return
          const channel = (socket = new WebSocket(endpoint))
          channel.onopen = () => channel.send(ticket)
          channel.onmessage = (event) => {
            const tags: unknown = JSON.parse(event.data)
            if (!Array.isArray(tags) || isClosed) return
            store.dispatch(dashboardApi.util.invalidateTags(tagList.filter((tag) => tags.includes(tag))))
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
