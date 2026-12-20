import { originals } from '@asyncvideo/contracts/original.model'
import { appendPart } from './upload.service.ts'
import { CaptionsDto, EditDto, UploadDto } from '@asyncvideo/contracts/request.dto'
import { db, transaction } from '@asyncvideo/core'
import { hashPassword } from '@asyncvideo/core/password'
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  GoneException,
  NotFoundException,
  Param,
  Patch,
  PayloadTooLargeException,
  Post,
  Put,
  Req,
} from '@nestjs/common'
import type { Request } from 'express'
import { identify } from './auth.service.ts'
import { maxFileBytes, uploadStatus } from './upload-status.service.ts'

import { id } from '@asyncvideo/contracts/schemas'
import { queryText } from '@asyncvideo/core/query'
const videoFieldsQuery = queryText(new URL('./sql/video-fields.sql', import.meta.url))
const fields = videoFieldsQuery
const previousUpload = queryText(new URL('./sql/previous-upload.sql', import.meta.url))
const lockOwner = 'SELECT id FROM users WHERE id=$1 FOR UPDATE'
const retired = 'This recording was deleted. Its upload cannot be resumed.'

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
    const { id: video, title, size, owner, originalList = [] } = UploadDto.parse(body)
    const reservedList = originalList.map((item) => ({ ...item, received: 0 }))
    if (owner && owner !== user.id)
      throw new BadRequestException('Account changed. Reconnect as the recording owner.')
    await transaction(async (client) => {
      await client.query(lockOwner, [user.id])
      const {
        rows: [previous],
      } = await client.query(previousUpload, [video])
      if (previous?.deleted) throw new GoneException(retired)
      if ([size, ...originalList.map((item) => item.size)].some((bytes) => bytes > maxFileBytes))
        throw new PayloadTooLargeException('Recording exceeds the server upload limit')
      if (previous) {
        if (previous.owner !== user.id || Number(previous.size) !== size) throw new ConflictException()
        const storedList = originals.parse(previous.originals)
        if (
          storedList.length !== reservedList.length ||
          reservedList.some(
            (item) =>
              !storedList.some(
                (old) => old.kind === item.kind && old.format === item.format && old.size === item.size,
              ),
          )
        )
          throw new ConflictException('Different original files already reserved')
        return
      }
      const { availableBytes } = await uploadStatus(user.id, client)
      const total = originalList.reduce((sum, item) => sum + item.size, size)
      if (total > availableBytes) throw new PayloadTooLargeException('Your storage quota is full')
      const created = await client.query(
        'INSERT INTO videos(id,title,size,owner,originals) VALUES($1,$2,$3,$4,$5)',
        [video, title, size, user.id, JSON.stringify(reservedList)],
      )
      if (!created.rowCount) throw new GoneException(retired)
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
    return appendPart(user.id, video, start, body)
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
  @Delete(':video/upload')
  async cancel(@Req() req: Request, @Param('video') video: string) {
    const user = await identify(req)
    const recording = id(video)
    return transaction(async (client) => {
      await client.query(lockOwner, [user.id])
      const result = await client.query(
        "UPDATE videos SET deleted=true WHERE id=$1 AND owner=$2 AND NOT deleted AND status='uploading' AND received<size",
        [recording, user.id],
      )
      if (result.rowCount) return {}
      const {
        rows: [previous],
      } = await client.query(previousUpload, [recording])
      if (previous?.deleted) throw new GoneException(retired)
      if (previous?.owner !== user.id) throw new NotFoundException()
      throw new ConflictException('The combined upload is complete. The recording was kept.')
    })
  }
  @Delete(':video')
  async remove(@Req() req: Request, @Param('video') video: string) {
    const user = await identify(req)
    await db.query('UPDATE videos SET deleted=true WHERE id=$1 AND owner=$2', [id(video), user.id])
    return {}
  }
}
