import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { releaseVersion } from '../apps/desktop/src/release-manifest.cjs'

const productPaths = new Set([
  '.dockerignore',
  '.env.example',
  '.npmrc',
  '.railway/package.json',
  '.railway/railway.ts',
  'Dockerfile',
  'LICENSE',
  'compose.yaml',
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'scripts/setup-local.mjs',
  'tsconfig.json',
])

const isProduct = (path) => {
  if (productPaths.has(path)) return true
  if (!path) return false
  const [area, ...partList] = path.split('/')
  if (!['apps', 'packages', 'patches'].includes(area)) return false
  if (
    partList.some((part) =>
      /^(?:__tests__|__fixtures__|tests?|fixtures|docs|e2e|\.storybook)$/.test(part),
    )
  )
    return false
  return !/\.(?:stories|story|spec|integration|test)\.[^/]+$|\.mdx?$/i.test(path)
}

const execute = (command, argsList) =>
  execFileSync(command, argsList, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }).trim()

const github = (repo, run) => {
  const request = (path, ...argsList) => run('gh', ['api', 'repos/' + repo + '/' + path, ...argsList])
  const get = (path) => JSON.parse(request(path))
  const list = (path, fields) => {
    const data = request(path, '--paginate', '--jq', '.[] | ' + fields + ' | @json')
    return data ? data.split('\n').map((line) => JSON.parse(line)) : []
  }
  return { get, list }
}

const productMerge = (api, repo, sha) => {
  const pullList = api.list(
    'commits/' + sha + '/pulls?per_page=100',
    '{number,merged_at,merge_commit_sha,base}',
  )
  const matchList = pullList.filter(
    (pull) =>
      pull.merged_at &&
      pull.merge_commit_sha === sha &&
      pull.base.ref === 'main' &&
      pull.base.repo.full_name === repo,
  )
  if (!matchList.length) return
  if (matchList.length !== 1) throw Error('Ambiguous merged pull request')
  const { number } = matchList[0]
  if (!Number.isSafeInteger(number) || number < 1) throw Error('Invalid pull request number')
  const path = 'pulls/' + number
  const { changed_files: count } = api.get(path)
  const fileList = api.list(path + '/files?per_page=100', '{filename,previous_filename,status}')
  if (
    count !== fileList.length ||
    fileList.some((file) => !file.filename || (file.status === 'renamed' && !file.previous_filename))
  )
    throw Error('Incomplete pull request file list')
  if (fileList.some((file) => isProduct(file.filename) || isProduct(file.previous_filename)))
    return number
}

const previousRelease = (api, git) => {
  const latest = api.get('releases/latest')
  const tag = latest.tag_name
  releaseVersion(tag)
  if (latest.draft || latest.prerelease || !latest.published_at)
    throw Error('Missing published stable release')
  const stable = /^v\d+\.\d+\.\d+$/
  const localList = git('tag', '--list', '--sort=-version:refname', 'v*')
    .split('\n')
    .filter((name) => stable.test(name))
  const ref = 'refs/tags/' + tag
  const remoteList = api.list('git/matching-refs/tags/v', '{ref,object}')
  const remote = remoteList.find((item) => item.ref === ref)
  const known = new Set(localList.map((name) => 'refs/tags/' + name))
  if (
    localList[0] !== tag ||
    !remote ||
    remote.object.sha !== git('rev-parse', '--verify', ref) ||
    remoteList.some((item) => stable.test(item.ref.slice('refs/tags/'.length)) && !known.has(item.ref))
  )
    throw Error('Pending or inconsistent stable tags. Check the latest published release.')
  return tag
}

export const planPatch = (env, run = execute) => {
  const { GITHUB_REF: ref, GITHUB_REPOSITORY: repo, GITHUB_SHA: sha } = env
  if (ref !== 'refs/heads/main') return ''
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !/^[a-f0-9]{40}$/.test(sha))
    throw Error('Invalid release context')
  const api = github(repo, run)
  const number = productMerge(api, repo, sha)
  if (!number) return ''
  const git = (...argsList) => run('git', argsList)
  const previous = previousRelease(api, git)
  const released = git('rev-parse', '--verify', 'refs/tags/' + previous + '^{commit}')
  const ancestor = git('merge-base', released, sha)
  if (ancestor === sha) return ''
  if (ancestor !== released) throw Error('The previous release is not an ancestor of this merge')
  const [major, minor, patch] = previous.split('.')
  const tag = [major, minor, BigInt(patch) + 1n].join('.')
  return 'tag=' + tag + '\nprevious_tag=' + previous + '\npr_number=' + number + '\n'
}

if (import.meta.main) {
  const output = planPatch(process.env)
  if (output) appendFileSync(process.env.GITHUB_OUTPUT, output)
}
