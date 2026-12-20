import { originals, sourceKind } from '@asyncvideo/contracts/original.model'
import { id } from '@asyncvideo/contracts/schemas'
import { CHUNK_SIZE } from '@asyncvideo/contracts/upload.constants'
import { db } from '@asyncvideo/core'
import { report } from '@asyncvideo/core/report'
import * as storage from '@asyncvideo/core/storage'
import { Body, Controller, Get, NotFoundException, Param, Put, Req, Res } from '@nestjs/common'
import type { Request, Response } from 'express'
import { Readable } from 'node:stream'
import { identify } from './auth.service.ts'
import { appendPart } from './upload.service.ts'

@Controller('api/videos/:video/originals/:kind')
export class Originals {
  @Put('parts/:offset')
  async append(
    @Req() req: Request,
    @Param('video') video: string,
    @Param('kind') kind: string,
    @Param('offset') offset: string,
    @Body() body: unknown,
  ) {
    return appendPart((await identify(req)).id, video, offset, body, sourceKind.parse(kind))
  }

  @Get()
  async download(
    @Req() req: Request,
    @Res() res: Response,
    @Param('video') video: string,
    @Param('kind') kind: string,
  ) {
    const owner = await identify(req)
    const name = sourceKind.parse(kind)
    const {
      rows: [item],
    } = await db.query('SELECT id,originals FROM videos WHERE id=$1 AND owner=$2 AND NOT deleted', [
      id(video),
      owner.id,
    ])
    if (!item) throw new NotFoundException()
    const source = originals.parse(item.originals).find((file) => file.kind === name)
    if (!source || source.received !== source.size) throw new NotFoundException()
    const offsetList = Array.from(
      { length: Math.ceil(source.size / CHUNK_SIZE) },
      (_, i) => i * CHUNK_SIZE,
    )
    const body = Readable.from(offsetList).flatMap((offset: number) =>
      storage.read(storage.originalPart(item.id, name, offset)),
    )
    res.set({
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': 'attachment; filename="' + item.id + '-' + name + '.' + source.format + '"',
      'Content-Length': String(source.size),
      'Cache-Control': 'private, no-store',
    })
    body.on('error', (error) => {
      if (!storage.isMissingObject(error)) report('Source download interrupted', error)
      if (res.headersSent) return res.destroy()
      res.removeHeader('Content-Length')
      res.removeHeader('Content-Disposition')
      res.status(storage.isMissingObject(error) ? 404 : 503).end()
    })
    res.on('close', () => body.destroy())
    body.pipe(res)
  }
}
