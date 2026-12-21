import { readFile } from 'node:fs/promises'
import { preparePreview } from './preview-assets.mjs'

const file = new URL('../apps/desktop/package.json', import.meta.url)
const { version } = JSON.parse(await readFile(file, 'utf8'))
await preparePreview(process.env.PREVIEW_TAG, version, process.argv[2], process.argv[3])
