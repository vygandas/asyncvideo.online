import { CHUNK_SIZE } from '@asyncvideo/contracts/upload.constants'
import { CaptionsDto, EditDto, UploadDto } from '@asyncvideo/contracts/request.dto'
import { db, settings, transaction } from '@asyncvideo/core'
import { hashPassword } from '@asyncvideo/core/password'
import * as storage from '@asyncvideo/core/storage'
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  PayloadTooLargeException,
  Post,
  Put,
  Req,
} from '@nestjs/common'
import type { Request } from 'express'
import { z } from 'zod'
import { identify } from './auth.service.ts'

import { id } from '@asyncvideo/contracts/schemas'
import { queryText } from '@asyncvideo/core/query'
const videoFieldsQuery = queryText(new URL('./sql/video-fields.sql', import.meta.url))
const fields = videoFieldsQuery

const owned = async (owner: string, video: string) => {
  const {
    rows: [item],
  } = await db.query('SELECT ' + fields + ' FROM videos v WHERE owner=$1 AND id=$2 AND NOT deleted', [
    owner,
    id(video),
  ])
  if (!item) throw new NotFoundException()
  return item
}
@Controller('api/videos')
export class Videos {
  @Get()
  async list(@Req() req: Request) {
    const user = await identify(req)
    return (
      await db.query(
        'SELECT ' + fields + ' FROM videos v WHERE owner=$1 AND NOT deleted ORDER BY created DESC',
        [user.id],
      )
    ).rows
  }
  @Get(':video')
  async one(@Req() req: Request, @Param('video') video: string) {
    return owned((await identify(req)).id, video)
  }

  @Post()
  async begin(@Req() req: Request, @Body() body: unknown) {
    const user = await identify(req)
    const { id: video, title, size, owner } = UploadDto.parse(body)
    if (owner && owner !== user.id)
      throw new BadRequestException('Account changed. Reconnect as the recording owner.')
    if (size > settings.MAX_UPLOAD_MB * 1048576)
      throw new PayloadTooLargeException('Recording exceeds the server upload limit')
    await transaction(async (client) => {
      await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [user.id])
      const {
        rows: [previous],
      } = await client.query('SELECT owner,size,deleted FROM videos WHERE id=$1', [video])
      if (previous) {
        if (previous.deleted || previous.owner !== user.id || Number(previous.size) !== size)
          throw new ConflictException()
        return
      }
      const {
        rows: [{ used }],
      } = await client.query('SELECT sum(size) AS used FROM videos WHERE owner=$1 AND NOT deleted', [
        user.id,
      ])
      if (Number(used) + size > settings.USER_QUOTA_MB * 1048576)
        throw new PayloadTooLargeException('Your storage quota is full')
      await client.query('INSERT INTO videos(id,title,size,owner) VALUES($1,$2,$3,$4)', [
        video,
        title,
        size,
        user.id,
      ])
    })
    return owned(user.id, video)
  }
  @Put(':video/parts/:offset')
  async append(
    @Req() req: Request,
    @Param('video') video: string,
    @Param('offset') start: string,
    @Body() body: unknown,
  ) {
    const user = await identify(req)
    const offset = z.coerce.number().int().nonnegative().parse(start)
    return transaction(async (client) => {
      const {
        rows: [item],
      } = await client.query(
        'SELECT size,received,status FROM videos WHERE id=$1 AND owner=$2 AND NOT deleted FOR UPDATE',
        [id(video), user.id],
      )
      if (!item) throw new NotFoundException()
      if (Number(item.received) !== offset || item.status !== 'uploading')
        throw new ConflictException('Resume from the current offset')
      if (!Buffer.isBuffer(body) || body.length !== Math.min(CHUNK_SIZE, Number(item.size) - offset))
        throw new BadRequestException('Incorrect part length')
      await storage.put(storage.part(video, offset), body)
      const received = offset + body.length
      await client.query(
        "UPDATE videos SET received=$2,status=CASE WHEN size=$2 THEN 'queued' ELSE 'uploading' END WHERE id=$1",
        [video, received],
      )
      return { received }
    })
  }
  @Patch(':video')
  async change(@Req() req: Request, @Param('video') video: string, @Body() body: unknown) {
    const user = await identify(req)
    const patch = EditDto.parse(body)
    if ('title' in patch)
      await db.query('UPDATE videos SET title=$3 WHERE id=$1 AND owner=$2', [
        id(video),
        user.id,
        patch.title,
      ])
    if (!('title' in patch))
      await db.query(
        'UPDATE videos SET access=$3,password=$4,token=gen_random_uuid() WHERE id=$1 AND owner=$2',
        [
          id(video),
          user.id,
          patch.access,
          'password' in patch ? await hashPassword(patch.password) : null,
        ],
      )
    return owned(user.id, video)
  }
  @Put(':video/captions')
  async captions(@Req() req: Request, @Param('video') video: string, @Body('text') text: unknown) {
    const user = await identify(req)
    const vtt = CaptionsDto.parse({ text }).text
    await db.query('UPDATE videos SET captions=$3 WHERE id=$1 AND owner=$2 AND NOT deleted', [
      id(video),
      user.id,
      vtt,
    ])
    return owned(user.id, video)
  }
  @Post(':video/retry')
  async retry(@Req() req: Request, @Param('video') video: string) {
    const user = await identify(req)
    await db.query(
      "UPDATE videos SET status='queued',lease=null WHERE id=$1 AND owner=$2 AND status='failed' AND NOT deleted",
      [id(video), user.id],
    )
    return owned(user.id, video)
  }
  @Delete(':video')
  async remove(@Req() req: Request, @Param('video') video: string) {
    const user = await identify(req)
    await db.query('UPDATE videos SET deleted=true WHERE id=$1 AND owner=$2', [id(video), user.id])
    return {}
  }
}
