import { readFile } from 'node:fs/promises'
import { report } from './report.ts'
import pg from 'pg'
import { z } from 'zod'

export const settings = z
  .object({
    DATABASE_URL: z.string().min(1),
    MAX_UPLOAD_MB: z.coerce.number().int().positive().max(51200).default(2048),
    USER_QUOTA_MB: z.coerce.number().int().positive().default(20480),
  })
  .parse(process.env)

export const db = new pg.Pool({ connectionString: settings.DATABASE_URL, max: 12 })
db.on('error', (error) => report('Database connection lost', error))

export const transaction = async <T>(work: (client: pg.PoolClient) => Promise<T>) => {
  const client = await db.connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export const migrate = async () => {
  const sql = await readFile(new URL('./schema.sql', import.meta.url), 'utf8')
  await transaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(13374110)')
    await client.query(sql)
    for (const [name, file] of [
      ['001-events', 'events.sql'],
      ['002-originals', 'originals.sql'],
      ['003-upload-ids', 'upload-ids.sql'],
      ['004-worker-status', 'worker-status.sql'],
    ]) {
      const applied = await client.query(
        'INSERT INTO migrations(name) VALUES ($1) ON CONFLICT DO NOTHING',
        [name],
      )
      if (applied.rowCount) await client.query(await readFile(new URL(file, import.meta.url), 'utf8'))
    }
  })
}
