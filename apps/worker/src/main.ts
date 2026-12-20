import { Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import 'reflect-metadata'
import { VideoWorker } from './video.worker.ts'

@Module({ providers: [VideoWorker] })
class WorkerModule {}
const worker = await NestFactory.createApplicationContext(WorkerModule)
await worker.get(VideoWorker).run()
await worker.close()
