import { CHUNK_SIZE } from '@asyncvideo/contracts/upload.constants'
import { originals, type SourceKind } from '@asyncvideo/contracts/original.model'
import { id } from '@asyncvideo/contracts/schemas'
import { transaction } from '@asyncvideo/core'
import * as storage from '@asyncvideo/core/storage'
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common'
import { z } from 'zod'

export const appendPart = async (
  owner: string,
  video: string,
  start: string,
  body: unknown,
  kind?: SourceKind,
) => {
  const offset = z.coerce.number().int().nonnegative().parse(start)
  return transaction(async (client) => {
    const {
      rows: [item],
    } = await client.query(
      'SELECT id,size,received,status,originals FROM videos WHERE id=$1 AND owner=$2 AND NOT deleted FOR UPDATE',
      [id(video), owner],
    )
    if (!item) throw new NotFoundException()
    const originalList = originals.parse(item.originals)
    const source = originalList.find((file) => file.kind === kind)
    if (kind && !source) throw new NotFoundException()
    const file = source ?? item
    const size = Number(file.size)
    if (Number(file.received) !== offset || offset >= size || (!source && item.status !== 'uploading'))
      throw new ConflictException('Resume from the current offset')
    if (!Buffer.isBuffer(body) || body.length !== Math.min(CHUNK_SIZE, size - offset))
      throw new BadRequestException('Incorrect part length')
    const key = source
      ? storage.originalPart(item.id, source.kind, offset)
      : storage.part(item.id, offset)
    await storage.put(key, body)
    const received = offset + body.length
    if (source) {
      source.received = received
      await client.query('UPDATE videos SET originals=$2 WHERE id=$1', [
        item.id,
        JSON.stringify(originalList),
      ])
      return { received }
    }
    await client.query(
      "UPDATE videos SET received=$2,status=CASE WHEN size=$2 THEN 'queued' ELSE 'uploading' END WHERE id=$1",
      [item.id, received],
    )
    return { received }
  })
}
