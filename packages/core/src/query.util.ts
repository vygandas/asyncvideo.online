import { readFileSync } from 'node:fs'
export const queryText = (url: URL) => readFileSync(url, 'utf8').trim()
