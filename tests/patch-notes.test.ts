import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../scripts/patch-notes.mjs', import.meta.url))
const defaults = {
  GITHUB_REPOSITORY: 'MyOrg/AsyncVideo.Online',
  GITHUB_REF_NAME: 'v12.3.10',
  PREVIOUS_TAG: 'v12.3.9',
  PR_NUMBER: '842',
  PR_TITLE: 'Recover interrupted recordings',
}
const render = (settings: NodeJS.ProcessEnv) =>
  spawnSync(process.execPath, [script], { env: { ...defaults, ...settings }, encoding: 'utf8' })

const notesFor = (settings: NodeJS.ProcessEnv = {}) => {
  const result = render(settings)
  assert.ifError(result.error)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stderr, '')
  return result.stdout
}

test('patch notes pin every download and setup instruction to the release', () => {
  const notes = notesFor()
  const root = 'https://github.com/MyOrg/AsyncVideo.Online'
  const downloads = root + '/releases/download/v12.3.10/'
  const assetList = [
    'Asyncvideo-12.3.10-arm64.dmg',
    'Asyncvideo-12.3.10-x64.dmg',
    'Asyncvideo-12.3.10.exe',
    'Asyncvideo-12.3.10.AppImage',
    'Asyncvideo-12.3.10-arm64.zip',
    'Asyncvideo-12.3.10-x64.zip',
    'SHA256SUMS',
    'SHA256SUMS.sig',
    'Asyncvideo-12.3.10-server-linux-amd64.tar.gz',
  ]
  const linkList = Array.from(notes.matchAll(/\]\(([^)]+)\)/g), (match) => match[1])
  assert.deepEqual(
    linkList.filter((url) => url.includes('/releases/download/')),
    assetList.map((name) => downloads + name),
  )
  assert.ok(notes.includes("### What's changed"))
  assert.ok(
    notes.includes('[PR #842](' + root + '/pull/842) · <code>Recover interrupted recordings</code>'),
  )
  assert.ok(linkList.includes(root + '/compare/v12.3.9...v12.3.10'))
  assert.ok(linkList.includes(root + '/archive/refs/tags/v12.3.10.zip'))
  assert.ok(linkList.includes(root + '/blob/v12.3.10/docs/releases.md#verify-a-manual-download'))
  assert.ok(linkList.includes(root + '/issues/new'))
  const key = readFileSync(new URL('../docs/releases/update-public.b64', import.meta.url), 'utf8').trim()
  assert.ok(notes.includes(key))
  assert.ok(notes.includes('ASYNCVIDEO_IMAGE=ghcr.io/myorg/asyncvideo.online:v12.3.10'))
  assert.ok(notes.includes('docker load -i Asyncvideo-12.3.10-server-linux-amd64.tar.gz'))
  assert.ok(notes.includes('Upgrades and limits'))
  assert.doesNotMatch(notes, /{{|}}|vygandas|0\.1\.0/)
})

test('the PR title is literal single-line text even when it contains markup and mentions', () => {
  const title = '録画 @team/user #78 </code><a> [click](https://bad.example/) www.bad.example {{tag}} $&'
  const extra = '## New section &lt;script&gt; ' + String.fromCharCode(96) + '$(id)'
  const notes = notesFor({ PR_TITLE: '  ' + title + '\n\r\n\u202e' + extra + '\t' })
  const literal = notes.match(/<code>(.*)<\/code>/)?.[1]
  assert.ok(literal)
  assert.match(literal, /^(?:[\p{L}\p{N} ]|&#\d+;)+$/u)
  assert.equal(
    literal.replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code))),
    title + ' ' + extra,
  )
  assert.doesNotMatch(notes, /@team|bad\.example|<a>|\u202e|\n## New section/)
})

test('invalid release coordinates and missing PR data fail without emitting partial notes', () => {
  const invalidList = [
    { GITHUB_REPOSITORY: 'myorg/..' },
    { GITHUB_REPOSITORY: 'owner/app#fake' },
    { GITHUB_REF_NAME: 'v12.3.10-preview.1' },
    { PREVIOUS_TAG: 'v12.3.10' },
    { PREVIOUS_TAG: 'v12.3.11' },
    { PREVIOUS_TAG: 'v12.2.9' },
    { PREVIOUS_TAG: 'latest' },
    { PR_NUMBER: '0' },
    { PR_NUMBER: '1)@team' },
    { PR_NUMBER: '011' },
    { PR_TITLE: ' \t\n' },
    { PR_TITLE: undefined },
  ]
  for (const settings of invalidList) {
    const result = render(settings)
    assert.ifError(result.error)
    assert.notEqual(result.status, 0)
    assert.equal(result.stdout, '')
  }
})
