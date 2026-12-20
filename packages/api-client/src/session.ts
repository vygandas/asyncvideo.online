import { api } from './client.ts'
import { desktop } from './desktop.ts'
import { sessionSchema } from '@asyncvideo/contracts/response.schema'
import { userSchema } from '@asyncvideo/contracts/user.model'
export const readSession = async () => {
  if (!desktop) return { user: sessionSchema.parse(await api('/session')).user }
  const connection = await desktop.state()
  return { connection, user: connection.server ? userSchema.parse(await api('/me')) : null }
}
