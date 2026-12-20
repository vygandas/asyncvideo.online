import { CHUNK_SIZE } from '@asyncvideo/contracts/upload.constants'
import { execFile } from 'node:child_process'
import { appendFile, mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

import * as storage from '@asyncvideo/core/storage'

const run = promisify(execFile)

export const render = async (id: string, attempt: string, size: number) => {
  const cwd = await mkdtemp(join(tmpdir(), 'asyncvideo-'))
  try {
    const path = join(cwd, 'source')
    for (let offset = 0; offset < size; offset += CHUNK_SIZE) {
      const part = await storage.read(storage.part(id, offset))
      await appendFile(path, part)
    }
    await run(
      'ffmpeg',
      [
        '-nostdin',
        '-hide_banner',
        '-loglevel',
        'error',
        '-threads',
        '2',
        '-protocol_whitelist',
        'file',
        '-format_whitelist',
        'matroska,webm,mov,mp4,m4a,3gp,3g2,mj2',
        '-i',
        'source',
        '-map',
        '0:V:0',
        '-map',
        '0:a:0?',
        '-vf',
        "scale=w='min(iw,1920)':h='min(ih,1080)':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,fps=30",
        '-c:v',
        'libx264',
        '-threads',
        '3',
        '-preset',
        'veryfast',
        '-crf',
        '21',
        '-pix_fmt',
        'yuv420p',
        '-g',
        '120',
        '-keyint_min',
        '120',
        '-sc_threshold',
        '0',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-ac',
        '2',
        '-ar',
        '48000',
        '-f',
        'hls',
        '-hls_time',
        '4',
        '-hls_playlist_type',
        'vod',
        '-hls_flags',
        'independent_segments',
        '-hls_segment_filename',
        'part%05d.ts',
        'index.m3u8',
      ],
      { cwd, timeout: 4 * 3600000 },
    )
    const playlist = await readFile(join(cwd, 'index.m3u8'), 'utf8')
    const duration = Array.from(playlist.matchAll(/#EXTINF:([\d.]+)/g)).reduce(
      (sum, m) => sum + Number(m[1]),
      0,
    )
    if (!duration || !playlist.includes('#EXT-X-ENDLIST')) throw new Error('Empty video')
    await run(
      'ffmpeg',
      [
        '-nostdin',
        '-loglevel',
        'error',
        '-i',
        'part00000.ts',
        '-frames:v',
        '1',
        '-vf',
        'scale=720:-2',
        '-q:v',
        '3',
        'poster.jpg',
      ],
      { cwd, timeout: 30000 },
    )
    for (const name of await readdir(cwd)) {
      if (name !== 'source')
        await storage.put(id + '/' + attempt + '/' + name, await readFile(join(cwd, name)))
    }
    return duration
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
}
