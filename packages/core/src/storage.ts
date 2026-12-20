import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { Readable } from 'node:stream'

export const isMissingObject = (error: unknown) =>
  error instanceof NoSuchKey || (error instanceof Error && 'code' in error && error.code === 'ENOENT')
const Bucket = process.env.S3_BUCKET
const s3 = Bucket
  ? new S3Client({
      region: process.env.AWS_REGION || 'auto',
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: process.env.S3_PATH_STYLE === 'true',
      requestChecksumCalculation: 'WHEN_REQUIRED',
    })
  : null
const root = resolve(process.env.DATA_DIR || '.data')
const folder = 'asyncvideo/'

export const part = (id: string, offset: number) => {
  return id + '/input/' + offset
}
export const originalPart = (id: string, kind: string, offset: number) =>
  id + '/originals/' + kind + '/' + offset
export const put = async (key: string, body: Buffer) => {
  if (s3) {
    await s3.send(new PutObjectCommand({ Bucket, Key: folder + key, Body: body }))
    return
  }
  const file = resolve(root, key)
  await mkdir(dirname(file), { recursive: true })
  const temp = file + '.' + randomUUID()
  await writeFile(temp, body, { mode: 0o600 })
  await rename(temp, file)
}
export const read = async (key: string): Promise<Readable> => {
  if (!s3) return createReadStream(resolve(root, key))
  const response = await s3.send(new GetObjectCommand({ Bucket, Key: folder + key }))
  if (!(response.Body instanceof Readable)) throw new Error('Empty object store response')
  return response.Body
}
export const purge = async (directory: string) => {
  if (!s3) return rm(resolve(root, directory), { recursive: true, force: true })
  for (;;) {
    const files = await s3.send(new ListObjectsV2Command({ Bucket, Prefix: folder + directory + '/' }))
    if (!files.Contents?.length) return
    const result = await s3.send(
      new DeleteObjectsCommand({
        Bucket,
        Delete: { Objects: files.Contents.map(({ Key }) => ({ Key })) },
      }),
    )
    if (result.Errors?.length) throw new Error('Failed to remove objects')
  }
}
