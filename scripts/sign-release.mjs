import { signRelease } from './release-signing.mjs'

await signRelease(process.env, 'builds')
