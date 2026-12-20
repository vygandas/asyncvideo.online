import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

export const secret = () => randomBytes(32).toString('base64url')
export const digest = (key: string) => createHash('sha256').update(key).digest('hex')

const derive = (value: string, salt: string) => {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(value, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  )
}
export const hashPassword = async (value: string) => {
  const salt = secret()
  return salt + '.' + (await derive(value, salt)).toString('hex')
}
export const matches = async (value: string, stored: string) => {
  const [salt, hash] = stored.split('.')
  const key = await derive(value, salt)
  return Boolean(hash) && timingSafeEqual(key, Buffer.from(hash, 'hex'))
}
