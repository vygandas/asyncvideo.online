import { db } from '@asyncvideo/core'
import { report } from '@asyncvideo/core/report'

export const registerWorker = async () => {
  const id = crypto.randomUUID()
  const pulse = async () => {
    await db.query(
      'INSERT INTO worker_heartbeats(id) VALUES($1) ON CONFLICT(id) DO UPDATE SET last_seen=now()',
      [id],
    )
  }
  await pulse()
  let pending: Promise<void> | undefined
  const timer = setInterval(() => {
    if (pending) return
    pending = pulse()
      .catch((error) => report('Worker heartbeat failed', error))
      .finally(() => {
        pending = undefined
      })
  }, 10000)
  return async () => {
    clearInterval(timer)
    await pending
    await db.query('DELETE FROM worker_heartbeats WHERE id=$1', [id])
  }
}
