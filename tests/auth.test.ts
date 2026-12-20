import assert from 'node:assert/strict'
import test from 'node:test'
import { hashPassword, matches } from '../packages/core/src/password.ts'

test('password hashes have independent salts and reject a different password', async () => {
  const hash = await hashPassword('same password')
  assert.notEqual(hash, await hashPassword('same password'))
  assert.equal(await matches('same password', hash), true)
  assert.equal(await matches('other password', hash), false)
  assert.equal(await matches('guess', 'missing.'), false)
})
