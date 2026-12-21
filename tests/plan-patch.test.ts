import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { type TestContext } from 'node:test'

const { planPatch } = createRequire(import.meta.url)('../scripts/plan-patch.mjs')
const repository = 'example/video'
const previous = 'v3.10.29'
const expected = 'tag=v3.10.30\nprevious_tag=v3.10.29\npr_number=123\n'

interface ChangedFile {
  filename: string
  previous_filename?: string
  status?: string
}

const fixture = (t: TestContext) => {
  const cwd = mkdtempSync(join(tmpdir(), 'asyncvideo-patch-'))
  t.after(() => rmSync(cwd, { force: true, recursive: true }))
  const git = (...argsList: string[]) => execFileSync('git', argsList, { cwd, encoding: 'utf8' }).trim()
  git('init', '-q', '-b', 'main')
  git('config', 'user.name', 'Test')
  git('config', 'user.email', 'test@example.invalid')
  git('config', 'commit.gpgSign', 'false')
  git('config', 'tag.gpgSign', 'false')
  const commit = (title: string) => {
    git('commit', '-q', '--allow-empty', '-m', title)
    return git('rev-parse', 'HEAD')
  }
  const old = commit('old')
  git('tag', 'v3.9.200')
  const released = commit('released')
  git('tag', '-a', previous, '-m', previous)
  const sha = commit('merged')
  git('tag', 'v4.0.0-preview.1')
  const env = { GITHUB_REF: 'refs/heads/main', GITHUB_SHA: sha, GITHUB_REPOSITORY: repository }
  const pull = {
    merged_at: '2026-01-01',
    merge_commit_sha: sha,
    base: { ref: 'main', repo: { full_name: repository } },
    number: 123,
  }
  const fileList: ChangedFile[] = [{ filename: 'apps/api/src/main.ts' }]
  const live = {
    pullList: [pull],
    fileList,
    release: { tag_name: previous, published_at: '2025-12-01', draft: false, prerelease: false },
    tagList: [{ ref: 'refs/tags/' + previous, object: { sha: git('rev-parse', previous) } }],
    changed: 1,
  }
  const run = (command: string, argsList: string[]) => {
    if (command === 'git') return git(...argsList)
    assert.equal(command, 'gh')
    assert.equal(argsList[0], 'api')
    const prefix = 'repos/' + repository + '/'
    const path = argsList[1].slice(prefix.length)
    assert.ok(argsList[1].startsWith(prefix))
    if (path === 'releases/latest') return JSON.stringify(live.release)
    if (path === 'pulls/123') return JSON.stringify({ changed_files: live.changed })
    assert.ok(argsList.includes('--paginate'))
    assert.ok(argsList.includes('--jq'))
    const responses: Record<string, object[]> = {
      ['commits/' + env.GITHUB_SHA + '/pulls?per_page=100']: live.pullList,
      'pulls/123/files?per_page=100': live.fileList,
      'git/matching-refs/tags/v': live.tagList,
    }
    assert.ok(Object.hasOwn(responses, path), path)
    return responses[path].map((item) => JSON.stringify(item)).join('\n')
  }
  return { env, git, commit, pull, live, old, released, plan: () => planPatch(env, run) }
}

test('only the exact merged pull request into this repository main is eligible', (t) => {
  const { env, live, plan, pull } = fixture(t)
  env.GITHUB_REF = 'refs/heads/feature'
  assert.equal(plan(), '')
  env.GITHUB_REF = 'refs/heads/main'
  live.pullList = []
  assert.equal(plan(), '')
  live.pullList = [
    { ...pull, merged_at: '' },
    { ...pull, merge_commit_sha: 'f'.repeat(40) },
    { ...pull, base: { ...pull.base, ref: 'other' } },
    { ...pull, base: { ...pull.base, repo: { full_name: 'other/video' } } },
  ]
  assert.equal(plan(), '')
  live.pullList.push(pull)
  assert.equal(plan(), expected)
  live.pullList.push({ ...pull, number: 124 })
  assert.throws(plan, /Ambiguous/)
})

test('ignores docs, CI, tests and stories but checks every file including old rename paths', (t) => {
  const { live, plan } = fixture(t)
  live.fileList = [
    'README.md',
    'docs/hosting.md',
    '.github/workflows/check.yml',
    '.railway/scaffold.test.ts',
    'apps/api/README.md',
    'apps/api/src/one.spec.ts',
    'packages/ui/.storybook/main.ts',
    'packages/ui/src/button.atom.stories.tsx',
    'packages/core/tests/one.ts',
    'scripts/plan-patch.mjs',
    'tests/browser.integration.ts',
    ...Array.from({ length: 100 }, (_, index) => 'docs/' + index + '.md'),
  ].map((filename) => ({ filename }))
  live.changed = live.fileList.length
  assert.equal(plan(), '')
  live.changed++
  assert.throws(plan, /Incomplete/)
  live.fileList.push({ filename: 'docs/old.md', status: 'renamed' })
  assert.throws(plan, /Incomplete/)
  live.fileList[live.changed - 1].previous_filename = 'packages/core/src/feature.ts'
  assert.equal(plan(), expected)
})

test('shipped sources, assets, dependencies and server packaging warrant a patch', (t) => {
  const { live, plan } = fixture(t)
  for (const filename of [
    'apps/web/public/icon.png',
    'apps/desktop/release.config.cjs',
    'packages/core/src/migrations/one.sql',
    'apps/worker/package.json',
    'pnpm-workspace.yaml',
    'pnpm-lock.yaml',
    'package.json',
    'Dockerfile',
    'compose.yaml',
    '.dockerignore',
    '.railway/railway.ts',
    'scripts/setup-local.mjs',
  ]) {
    live.fileList = [{ filename }]
    assert.equal(plan(), expected, filename)
  }
})

test('queued merges can retry until published, stale or already released commits skip', (t) => {
  const { env, pull, plan, commit, old, released } = fixture(t)
  commit('next main merge')
  assert.equal(plan(), expected)
  assert.equal(plan(), expected)
  for (const sha of [released, old]) {
    env.GITHUB_SHA = sha
    pull.merge_commit_sha = sha
    assert.equal(plan(), '')
  }
})

test('divergent histories, missing release metadata, pending and moved tags fail closed', (t) => {
  const { env, git, live, plan, commit, pull, old } = fixture(t)
  live.release.draft = true
  assert.throws(plan, /Missing published/)
  live.release.draft = false
  live.tagList.push({ ref: 'refs/tags/v3.10.30', object: { sha: env.GITHUB_SHA } })
  assert.throws(plan, /inconsistent/)
  live.tagList.pop()
  const original = live.tagList[0].object.sha
  live.tagList[0].object.sha = old
  assert.throws(plan, /inconsistent/)
  live.tagList[0].object.sha = original
  git('checkout', '-q', '-b', 'diverged', old)
  env.GITHUB_SHA = commit('diverged')
  pull.merge_commit_sha = env.GITHUB_SHA
  assert.throws(plan, /not an ancestor/)
  git('tag', 'v3.10.31')
  assert.throws(plan, /inconsistent/)
})
