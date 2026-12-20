import { AccountDto, BrandDto, KeyDto, LoginDto, UserStateDto } from '@asyncvideo/contracts/request.dto'
import { db, transaction } from '@asyncvideo/core'
import { digest, hashPassword, matches, secret } from '@asyncvideo/core/password'
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common'

import { cookie, cookieOpts, identify } from './auth.service.ts'
import { id } from '@asyncvideo/contracts/schemas'
import type { Request, Response } from 'express'
import { z } from 'zod'

import { queryText } from '@asyncvideo/core/query'
import { uploadStatus } from './upload-status.service.ts'
const devicesQuery = queryText(new URL('./sql/devices.sql', import.meta.url))
@Controller('api')
export class Accounts {
  @Post('login')
  async login(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const { email, password } = LoginDto.parse(body)
    const {
      rows: [user],
    } = await db.query('SELECT * FROM users WHERE email=$1 AND NOT disabled', [email])
    if (!(await matches(password, user?.password || 'missing.')) || !user)
      throw new UnauthorizedException('Email or password is incorrect')
    const key = secret()
    await db.query(
      "INSERT INTO credentials(owner,digest,expires) VALUES($1,$2,now()+interval '7 days')",
      [user.id, digest(key)],
    )
    res.cookie('session', key, { ...cookieOpts, maxAge: 7 * 86400000 })
    return { id: user.id, email, admin: user.admin, disabled: false }
  }
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await db.query('DELETE FROM credentials WHERE digest=$1 AND name IS NULL', [
      digest(cookie(req, 'session')),
    ])
    res.clearCookie('session', cookieOpts)
    return {}
  }
  @Get('session')
  async session(@Req() req: Request) {
    try {
      return { user: await identify(req, 'browser') }
    } catch (error) {
      if (error instanceof UnauthorizedException) return { user: null }
      throw error
    }
  }
  @Get('me') me(@Req() req: Request) {
    return identify(req)
  }
  @Get('upload-status')
  async status(@Req() req: Request) {
    return uploadStatus((await identify(req)).id)
  }

  @Get('users')
  async users(@Req() req: Request) {
    await identify(req, 'admin')
    return (await db.query('SELECT id,email,admin,disabled FROM users ORDER BY email')).rows
  }
  @Post('users')
  async add(@Req() req: Request, @Body() body: unknown) {
    await identify(req, 'admin')
    const { email, password } = AccountDto.parse(body)
    const result = await db.query(
      'INSERT INTO users(email,password) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING id,email,admin,disabled',
      [email, await hashPassword(password)],
    )
    if (!result.rowCount) throw new ConflictException('This email is already in use')
    return result.rows[0]
  }
  @Patch('users/:uid')
  async disable(@Req() req: Request, @Param('uid') uid: string, @Body('disabled') value: unknown) {
    await identify(req, 'admin')
    const isDisabled = UserStateDto.parse({ disabled: value }).disabled
    await transaction(async (client) => {
      const result = await client.query('UPDATE users SET disabled=$2 WHERE id=$1 AND NOT admin', [
        id(uid),
        isDisabled,
      ])
      if (!result.rowCount) throw new BadRequestException()
      if (isDisabled) await client.query('DELETE FROM credentials WHERE owner=$1', [uid])
    })
    return {}
  }
  @Get('keys')
  async keys(@Req() req: Request) {
    const user = await identify(req, 'browser')
    return (await db.query(devicesQuery, [user.admin, user.id])).rows
  }
  @Post('keys')
  async issue(@Req() req: Request, @Body() body: unknown) {
    const user = await identify(req, 'browser')
    const { owner = user.id, name } = KeyDto.parse(body)
    if (owner !== user.id && !user.admin) throw new ForbiddenException()
    const key = 'av_' + secret()
    const result = await db.query(
      'INSERT INTO credentials(owner,digest,name) SELECT id,$2,$3 FROM users WHERE id=$1 AND NOT disabled RETURNING id',
      [owner, digest(key), name],
    )
    if (!result.rowCount) throw new BadRequestException('Choose an active user')
    return { key, id: result.rows[0].id }
  }
  @Delete('keys/:key')
  async revoke(@Req() req: Request, @Param('key') key: string) {
    const user = await identify(req, 'browser')
    await db.query('DELETE FROM credentials WHERE id=$1 AND name IS NOT NULL AND ($2 OR owner=$3)', [
      id(key),
      user.admin,
      user.id,
    ])
    return {}
  }
  @Get('brand')
  async brand() {
    const source = process.env.SOURCE_URL
    return {
      ...(await db.query('SELECT name,logo FROM brand')).rows[0],
      source: source ? z.httpUrl().parse(source) : '',
    }
  }
  @Put('brand')
  async update(@Req() req: Request, @Body() body: unknown) {
    await identify(req, 'admin')
    const { name, logo } = BrandDto.parse(body)
    await db.query('UPDATE brand SET name=$1,logo=$2', [name, logo])
    return this.brand()
  }
}
