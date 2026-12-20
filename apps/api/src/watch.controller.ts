import { PasswordDto, PlayDto } from '@asyncvideo/contracts/request.dto'
import { id } from '@asyncvideo/contracts/schemas'
import { db } from '@asyncvideo/core'
import { digest, matches, secret } from '@asyncvideo/core/password'
import { queryText } from '@asyncvideo/core/query'
import { report } from '@asyncvideo/core/report'
import * as storage from '@asyncvideo/core/storage'
import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Req,
  Res,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common'
import type { Request, Response } from 'express'
import { cookie, cookieOpts, identify } from './auth.service.ts'
const lookupQuery = queryText(new URL('./sql/lookup.sql', import.meta.url))
const playQuery = queryText(new URL('./sql/play.sql', import.meta.url))
const lookup = async (token: string) => {
  const {
    rows: [video],
  } = await db.query(lookupQuery, [id(token)])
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
    await db.query(playQuery, [video.id, session, seconds])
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
    const stream = await storage
      .read(video.id + '/' + video.attempt + '/' + asset)
      .catch((error: unknown) => {
        if (storage.isMissingObject(error)) throw new NotFoundException()
        throw new ServiceUnavailableException('Media storage unavailable', { cause: error })
      })
    stream.on('error', (error) => {
      const isMissing = storage.isMissingObject(error)
      if (!isMissing) report('Media stream interrupted', error)
      if (res.headersSent) return res.destroy()
      res.status(isMissing ? 404 : 503).end()
    })
    res.on('close', () => stream.destroy())
    stream.pipe(res.type(type))
  }
}
