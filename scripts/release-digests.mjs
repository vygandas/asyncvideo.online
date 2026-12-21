import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { join } from 'node:path'

export const releaseDigests = async (folder, fileList) => {
  const files = {}
  let checksums = ''
  for (const name of fileList) {
    const sha256 = createHash('sha256')
    const sha512 = createHash('sha512')
    let size = 0
    for await (const chunk of createReadStream(join(folder, name))) {
      sha256.update(chunk)
      sha512.update(chunk)
      size += chunk.length
    }
    if (!size) throw Error('Empty release file ' + name)
    files[name] = { size, sha512: sha512.digest('base64') }
    checksums += sha256.digest('hex') + '  ' + name + '\n'
  }
  return { files, checksums }
}
