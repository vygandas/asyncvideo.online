export const readPlaylist = (playlist: string) => {
  const lineList = playlist.trim().split(/\r?\n/)
  if (lineList[0] !== '#EXTM3U' || lineList.at(-1) !== '#EXT-X-ENDLIST')
    throw Error('Incomplete video playlist')
  const segmentList: string[] = []
  let duration = 0
  let seconds = 0
  for (const line of lineList.slice(1, -1)) {
    if (line.startsWith('#EXTINF:')) {
      const match = /^#EXTINF:(\d+(?:\.\d+)?),/.exec(line)
      if (seconds || !match || !(Number(match[1]) > 0)) throw Error('Invalid segment duration')
      seconds = Number(match[1])
      continue
    }
    if (!line || line.startsWith('#')) continue
    if (!seconds || line !== 'part' + String(segmentList.length).padStart(5, '0') + '.ts')
      throw Error('Unexpected video segment')
    segmentList.push(line)
    duration += seconds
    seconds = 0
  }
  if (seconds || !segmentList.length || !Number.isFinite(duration))
    throw Error('Empty or incomplete video')
  return { segmentList, duration }
}
