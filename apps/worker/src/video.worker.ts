import { report } from '@asyncvideo/core/report'
import { db, migrate } from '@asyncvideo/core'
import { Injectable } from '@nestjs/common'

import { setTimeout as sleep } from 'node:timers/promises'

import * as storage from '@asyncvideo/core/storage'
import { render } from './render.ts'
import { registerWorker } from './heartbeat.service.ts'

import { queryText } from '@asyncvideo/core/query'
const claimQuery = queryText(new URL('./sql/claim.sql', import.meta.url))
const finishQuery = queryText(new URL('./sql/finish.sql', import.meta.url))
let isStopping = false
process.once('SIGINT', () => {
  isStopping = true
})
process.once('SIGTERM', () => {
  isStopping = true
})

@Injectable()
export class VideoWorker {
  async processNext() {
    const {
      rows: [job],
    } = await db.query(claimQuery)
    if (!job) return false
    const { id, attempt } = job
    const heartbeat = setInterval(() => {
      db.query(
        "UPDATE videos SET lease=now()+interval '2 minutes' WHERE id=$1 AND attempt IS NOT DISTINCT FROM $2",
        [id, attempt],
      ).catch((error) => report('Lease renewal failed', error))
    }, 30000)
    try {
      if (job.deleted) {
        await storage.purge(id)
        await db.query('DELETE FROM videos WHERE id=$1 AND deleted', [id])
        return true
      }
      if (job.purge_input) {
        await storage.purge(id + '/input')
        await db.query('UPDATE videos SET purge_input=false,lease=null WHERE id=$1', [id])
        return true
      }
      {
        console.log('Processing', id)
        if (job.previous) await storage.purge(id + '/' + job.previous)
        const seconds = await render(id, attempt, Number(job.size))
        const result = await db.query(finishQuery, [id, attempt, seconds])
        if (!result.rowCount) await storage.purge(id + '/' + attempt)
      }
    } catch (error) {
      report('Video processing failed', error)
      if (!job.deleted && !job.purge_input) {
        await db.query(
          "UPDATE videos SET status='failed',lease=null WHERE id=$1 AND attempt=$2 AND status='processing'",
          [id, attempt],
        )
      }
    } finally {
      clearInterval(heartbeat)
    }
    return true
  }

  async run() {
    await migrate()
    const unregister = await registerWorker()
    console.log('Worker ready')
    let maintenance = 0
    while (!isStopping) {
      try {
        if (Date.now() > maintenance) {
          await db.query(
            'DELETE FROM credentials WHERE expires<now(); DELETE FROM passes WHERE expires<now(); DELETE FROM socket_tickets WHERE expires<now()',
          )
          await db.query("DELETE FROM worker_heartbeats WHERE last_seen<now()-interval '1 hour'")
          maintenance = Date.now() + 3600000
        }
        if (!(await this.processNext())) await sleep(900)
      } catch (error) {
        report('Worker loop failed', error)
        await sleep(3000)
      }
    }
    try {
      await unregister()
    } finally {
      await db.end()
    }
  }
}
