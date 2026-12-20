import { configureStore } from '@reduxjs/toolkit'
import { dashboardApi } from './dashboard.api'
import { socketMiddleware } from './socket.middleware'
export const store = configureStore({
  reducer: { [dashboardApi.reducerPath]: dashboardApi.reducer },
  middleware: (get) => get().concat(dashboardApi.middleware, socketMiddleware),
})
