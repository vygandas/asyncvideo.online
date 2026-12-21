import { readFile } from 'node:fs/promises'
import { readFeed, releaseVersion } from '../apps/desktop/src/release-manifest.cjs'

const literalTitle = (input = '') => {
  const title = input.replace(/[\s\p{Cc}\p{Bidi_Control}]+/gu, ' ').trim()
  if (!title) throw Error('A pull request title is required')
  return title.replace(
    /[\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]/g,
    (symbol) => '&#' + symbol.charCodeAt(0) + ';',
  )
}

const {
  GITHUB_REPOSITORY: repository,
  GITHUB_REF_NAME: tag,
  PREVIOUS_TAG: previousTag,
  PR_NUMBER: prNumber,
  PR_TITLE: prTitle,
} = process.env
const version = releaseVersion(tag)
const [major, minor, patch] = version.split('.')
const [previousMajor, previousMinor, previousPatch] = releaseVersion(previousTag).split('.')
if (major !== previousMajor || minor !== previousMinor || BigInt(patch) <= BigInt(previousPatch))
  throw Error('Expected a newer patch in the same release series')
if (!/^[1-9]\d*$/.test(prNumber) || !Number.isSafeInteger(Number(prNumber)))
  throw Error('A positive pull request number is required')

const read = (file) => readFile(new URL(file, import.meta.url), 'utf8')
const publicKey = (await read('../docs/releases/update-public.b64')).trim()
const feed = readFeed(repository, publicKey)
const packageName = feed.repository.split('/')[1].toLowerCase()
if (packageName === '.' || packageName === '..') throw Error('Invalid release repository')
const root = 'https://github.com/' + repository
const values = {
  root,
  tag,
  version,
  previousTag,
  prNumber,
  title: literalTitle(prTitle),
  publicKey,
  package: packageName,
  docs: root + '/blob/' + tag + '/docs',
  downloads: root + '/releases/download/' + tag,
  image: 'ghcr.io/' + repository.toLowerCase() + ':' + tag,
}

const template = await read('./patch-notes.template.md')
const notes = template.replace(/{{(\w+)}}/g, (_, name) => {
  if (!Object.hasOwn(values, name)) throw Error('Unknown release notes field ' + name)
  return values[name]
})
process.stdout.write(notes)
