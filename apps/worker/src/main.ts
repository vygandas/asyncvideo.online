import { db, migrate } from '@asyncvideo/core'
import { Injectable, Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { setTimeout as sleep } from 'node:timers/promises'
import 'reflect-metadata'

import * as storage from '@asyncvideo/core/storage'
import { render } from './render.ts'

let stopping = false
process.once('SIGINT', () => {
  stopping = true
})
process.once('SIGTERM', () => {
  stopping = true
})

@Injectable()
class VideoWorker {
  async processNext() {
    const {
      rows: [job],
    } = await db.query(`
 WITH candidate AS (
  SELECT id,attempt AS previous FROM videos
   WHERE (deleted OR purge_input OR status IN ('queued','processing'))
     AND (lease IS NULL OR lease<now())
   ORDER BY deleted DESC,created FOR UPDATE SKIP LOCKED LIMIT 1
 )
 UPDATE videos v SET
  status=CASE WHEN deleted OR purge_input THEN status ELSE 'processing' END,
  lease=now()+interval '2 minutes',
  attempt=CASE WHEN deleted OR purge_input THEN attempt ELSE gen_random_uuid() END
 FROM candidate c WHERE v.id=c.id
 RETURNING v.id,v.size,v.deleted,v.purge_input,v.attempt,c.previous`)
    if (!job) return false
    const { id, attempt } = job
    const heartbeat = setInterval(() => {
      db.query(
        "UPDATE videos SET lease=now()+interval '2 minutes' WHERE id=$1 AND attempt IS NOT DISTINCT FROM $2",
        [id, attempt],
      ).catch(console.error)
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
        const result = await db.query(
          `UPDATE videos SET status='ready',duration=$3,lease=null,purge_input=true
    WHERE id=$1 AND attempt=$2`,
          [id, attempt, seconds],
        )
        if (!result.rowCount) await storage.purge(id + '/' + attempt)
      }
    } catch (error) {
      console.error('Job failed', id, error instanceof Error ? error.message.slice(-1200) : error)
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
    console.log('Worker ready')
    let maintenance = 0
    while (!stopping) {
      try {
        if (Date.now() > maintenance) {
          await db.query(
            'DELETE FROM credentials WHERE expires<now(); DELETE FROM passes WHERE expires<now(); DELETE FROM socket_tickets WHERE expires<now()',
          )
          maintenance = Date.now() + 3600000
        }
        if (!(await this.processNext())) await sleep(900)
      } catch (error) {
        console.error(error)
        await sleep(3000)
      }
    }
    await db.end()
  }
}
@Module({ providers: [VideoWorker] })
class WorkerModule {}
const worker = await NestFactory.createApplicationContext(WorkerModule)
await worker.get(VideoWorker).run()
await worker.close()
