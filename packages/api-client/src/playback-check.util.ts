import { readPlaylist } from '@asyncvideo/contracts/playlist.util'

type ReadAsset = (asset: string) => Promise<Uint8Array>

export const verifyPlayback = async (expectedDuration: number, readAsset: ReadAsset) => {
  const { segmentList, duration } = readPlaylist(new TextDecoder().decode(await readAsset('index.m3u8')))
  if (Math.abs(duration - expectedDuration) > 0.1) throw Error('Playback duration changed')
  for (const asset of new Set([segmentList[0], segmentList[segmentList.length - 1]])) {
    const data = await readAsset(asset)
    if (data.length < 188 * 3 || data.length % 188) throw Error('Incomplete video segment')
    for (let offset = 0; offset < data.length; offset += 188) {
      if (data[offset] !== 0x47) throw Error('Invalid video segment')
    }
  }
}
