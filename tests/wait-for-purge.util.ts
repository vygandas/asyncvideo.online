import { db } from '@asyncvideo/core'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

export const waitForPurge = async (schema: string, id: string) => {
  for (let i = 0; i < 60; i++) {
    const item = await db.query('SELECT id FROM "' + schema + '".videos WHERE id=$1', [id])
    if (!item.rowCount) return
    await delay(100)
  }
  assert.fail('Deleted video was not purged')
}
