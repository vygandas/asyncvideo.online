const segment = 0x18538067
const cluster = 0x1f43b675
const simpleBlock = 0xa3
const blockGroup = 0xa0
const width = (byte: number) => Math.clz32(byte) - 23

export const recoverWebm = async (blob: Blob) => {
  if (!blob.type.includes('webm')) return blob
  let position = 0
  let start = 0
  let page = new Uint8Array()
  let isPlayable = false
  while (position < blob.size) {
    if (position + 12 > start + page.length) {
      start = position
      page = new Uint8Array(await blob.slice(start, start + 1024 * 1024).arrayBuffer())
    }
    let offset = position - start
    const idWidth = width(page[offset])
    if (idWidth > 4 || offset + idWidth >= page.length) break
    let id = 0
    for (let i = 0; i < idWidth; i++) id = id * 256 + page[offset++]
    if (!position && id !== 0x1a45dfa3) return blob
    const sizeWidth = width(page[offset])
    if (sizeWidth > 8 || offset + sizeWidth > page.length) break
    let size = page[offset++] & (255 >> sizeWidth)
    for (let i = 1; i < sizeWidth; i++) size = size * 256 + page[offset++]
    const end = start + offset + (id === segment || id === cluster ? 0 : size)
    if (end > blob.size) break
    if (id === simpleBlock || id === blockGroup) isPlayable = true
    position = end
  }
  if (!isPlayable || position === blob.size) return blob
  return blob.slice(0, position, blob.type)
}
