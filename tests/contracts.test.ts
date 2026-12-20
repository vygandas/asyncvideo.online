import assert from 'node:assert/strict'
import test from 'node:test'
import {
  AccountDto,
  BrandDto,
  CaptionsDto,
  EditDto,
  KeyDto,
  LoginDto,
  PasswordDto,
  PlayDto,
  UploadDto,
  UserStateDto,
  validateBody,
} from '@asyncvideo/contracts/request.dto'
import { videoSchema } from '@asyncvideo/contracts/video.model'
import { isMissingObject } from '@asyncvideo/core/storage'

test('request examples pass the same validator used by the dashboard and API', () => {
  for (const dto of [
    AccountDto,
    BrandDto,
    CaptionsDto,
    EditDto,
    KeyDto,
    LoginDto,
    PasswordDto,
    PlayDto,
    UploadDto,
    UserStateDto,
  ]) {
    const metadata = dto.schema.meta()
    assert.ok(metadata?.description)
    assert.ok(metadata?.title)
    assert.ok(Array.isArray(metadata.examples))
    const example: unknown = metadata.examples[0]
    assert.deepEqual(dto.parse(example), example)
    assert.equal(dto.schema.safeParse(null).success, false)
    assert.throws(() => dto.parse(null))
  }
  assert.throws(() => validateBody('/videos', 'POST', { title: 'Example', size: -1 }))
  assert.throws(() => validateBody('/videos/test', 'PATCH', { access: 'password', password: 'short' }))
  assert.throws(() => validateBody('/watch/example/play', 'POST', { seconds: -1 }))
  assert.equal(videoSchema.safeParse({ status: 'unknown' }).success, false)
})
test('media storage distinguishes missing files from backend failures', () => {
  assert.ok(isMissingObject(Object.assign(new Error(), { code: 'ENOENT' })))
  assert.equal(isMissingObject(Object.assign(new Error(), { code: 'EACCES' })), false)
  assert.equal(isMissingObject(new Error('Timeout')), false)
})
