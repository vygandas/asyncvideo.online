import { CHUNK_SIZE } from '@asyncvideo/contracts'
import { CaptionsDto, EditDto, PasswordDto, PlayDto, UploadDto } from '@asyncvideo/contracts/request.dto'
import { db, settings, transaction } from '@asyncvideo/core'
import { digest, hashPassword, matches, secret } from '@asyncvideo/core/password'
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
  Res,
  UnauthorizedException,
} from '@nestjs/common'
import type { Request, Response } from 'express'
import { z } from 'zod'
import { cookie, cookieOpts, identify } from './auth.ts'

import { id } from '@asyncvideo/contracts/schemas'
const fields = `id,title,created,token,status,access,received::float8,size::float8,duration,captions IS NOT NULL AS captions,
 (SELECT count(*)::int FROM plays WHERE video=v.id) AS views,
 (SELECT coalesce(sum(seconds),0)::float8 FROM plays WHERE video=v.id) AS seconds`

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

const lookup = async (token: string) => {
  const {
    rows: [video],
  } = await db.query(
    `SELECT v.id,owner,title,access,v.password,duration,captions,v.created,attempt
 FROM videos v JOIN users u ON owner=u.id WHERE token=$1 AND NOT deleted AND NOT disabled AND status='ready'`,
    [id(token)],
  )
  if (!video) throw new NotFoundException()
  return video
}
const authorize = async (req: Request, token: string) => {
  const video = await lookup(token)
  if (video.access === 'unlisted') return video
  if (cookie(req, 'session') || req.headers.authorization) {
    const viewer = await identify(req).catch((error) => {
      if (!(error instanceof UnauthorizedException)) throw error
    })
    if (viewer?.id === video.owner) return video
  }
  if (video.access === 'private') throw new NotFoundException()
  const pass = cookie(req, 'watch_' + token)
  if (
    pass &&
    (
      await db.query('SELECT 1 FROM passes WHERE token=$1 AND digest=$2 AND expires>now()', [
        token,
        digest(pass),
      ])
    ).rowCount
  )
    return video
  throw new UnauthorizedException('Password required')
}

@Controller('api/watch/:token')
export class Watch {
  @Get()
  async info(@Req() req: Request, @Param('token') token: string) {
    const { title, created, duration, captions } = await authorize(req, token)
    return { title, created, duration, captions: !!captions }
  }
  @Post('unlock')
  async unlock(
    @Param('token') token: string,
    @Body('password') password: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    const video = await lookup(token)
    if (!video.password || !(await matches(PasswordDto.parse({ password }).password, video.password)))
      throw new UnauthorizedException('Incorrect password')
    const key = secret()
    await db.query(
      "INSERT INTO passes(digest,video,token,expires) VALUES($1,$2,$3,now()+interval '8 hours')",
      [digest(key), video.id, token],
    )
    res.cookie('watch_' + token, key, {
      ...cookieOpts,
      path: '/api/watch/' + token,
      maxAge: 8 * 3600000,
    })
    return {}
  }
  @Post('play')
  async play(@Req() req: Request, @Param('token') token: string, @Body() body: unknown) {
    const video = await authorize(req, token)
    const { session, seconds } = PlayDto.parse(body)
    await db.query(
      `INSERT INTO plays(video,session,seconds) VALUES($1,$2,$3)
    ON CONFLICT (video,session) DO UPDATE SET seconds=greatest(plays.seconds,excluded.seconds)`,
      [video.id, session, seconds],
    )
    return {}
  }
  @Get(':asset')
  async media(
    @Req() req: Request,
    @Param('token') token: string,
    @Param('asset') asset: string,
    @Res() res: Response,
  ) {
    const video = await authorize(req, token)
    if (asset === 'captions.vtt' && video.captions) return res.type('text/vtt').send(video.captions)
    const type =
      asset === 'index.m3u8'
        ? 'application/vnd.apple.mpegurl'
        : asset === 'poster.jpg'
          ? 'image/jpeg'
          : /^part\d+\.ts$/.test(asset)
            ? 'video/mp2t'
            : null
    if (!type) throw new NotFoundException()
    const stream = await storage.read(video.id + '/' + video.attempt + '/' + asset).catch(() => {
      throw new NotFoundException()
    })
    stream.on('error', () => {
      if (res.headersSent) return res.destroy()
      res.status(404).end()
    })
    res.on('close', () => stream.destroy())
    stream.pipe(res.type(type))
  }
}
