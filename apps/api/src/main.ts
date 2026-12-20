import { CHUNK_SIZE } from '@asyncvideo/contracts/upload.constants'
import { db, migrate } from '@asyncvideo/core'
import { Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import { fileURLToPath } from 'node:url'
import 'reflect-metadata'
import { ApiExceptionFilter } from './exception.filter.ts'
import { Accounts } from './accounts.controller.ts'
import { bootstrap, origin } from './auth.service.ts'
import { Events, startEvents } from './events.ts'
import { mountMcp } from './mcp.ts'
import { openapi } from './openapi.ts'
import { Originals } from './originals.controller.ts'
import { Videos } from './videos.controller.ts'
import { Watch } from './watch.controller.ts'

@Module({ controllers: [Accounts, Videos, Originals, Watch, Events] })
class App {}
await migrate()
await bootstrap()
const app = await NestFactory.create<NestExpressApplication>(App, { bodyParser: false })
app.useGlobalFilters(new ApiExceptionFilter())
if (process.env.PROXY_HOPS) app.set('trust proxy', Number(process.env.PROXY_HOPS))
app.use(
  helmet({
    referrerPolicy: { policy: 'no-referrer' },
    contentSecurityPolicy: {
      directives: {
        'upgrade-insecure-requests': null,
        'media-src': ["'self'", 'blob:'],
        'worker-src': ["'self'", 'blob:'],
        'font-src': ["'self'"],
        'frame-ancestors': ["'none'"],
      },
    },
  }),
)
const server: express.Express = app.getHttpAdapter().getInstance()
server.get('/api/openapi.json', (_req, res) => res.json(openapi))
server.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'private, no-store')
  if (!['GET', 'HEAD'].includes(req.method) && req.headers.origin && req.headers.origin !== origin)
    return res.status(403).json({ message: 'Origin does not match PUBLIC_URL' })
  next()
})
server.use(['/api/login', '/api/watch/:token/unlock'], rateLimit({ windowMs: 60000, limit: 12 }))
server.use('/api/watch/:token/play', rateLimit({ windowMs: 60000, limit: 600 }))
server.use(express.json({ limit: '512kb' }))
mountMcp(server)
server.use(
  ['/api/videos/:video/parts', '/api/videos/:video/originals/:kind/parts'],
  express.raw({ type: 'application/octet-stream', limit: CHUNK_SIZE }),
)
server.get('/health', (_req, res, next) => {
  db.query('SELECT 1')
    .then(() => res.json({ ok: true }))
    .catch(next)
})
const dist = fileURLToPath(new URL('../../web/out/', import.meta.url))
server.use(express.static(dist, { index: false }))
server.get('/', (_req, res) => res.sendFile(dist + 'index.html'))
server.get('/watch/:token', (_req, res) => res.sendFile(dist + 'watch.html'))
startEvents(app.getHttpServer())
await app.listen(Number(process.env.PORT || 3080), process.env.HOST || '0.0.0.0')
console.log('Asyncvideo listening at ' + origin)
