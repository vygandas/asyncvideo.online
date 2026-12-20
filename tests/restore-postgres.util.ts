import { execFileSync, spawnSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import type { TestContext } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'

export const restorePostgres = async (test: TestContext) => {
  const password = crypto.randomUUID()
  const container = execFileSync(
    'docker',
    [
      'run',
      '--detach',
      '--rm',
      '--publish',
      '127.0.0.1::5432',
      '--tmpfs',
      '/var/lib/postgresql/data',
      '--env',
      'POSTGRES_PASSWORD',
      'postgres:17-alpine',
    ],
    {
      env: { ...process.env, POSTGRES_PASSWORD: password },
      encoding: 'utf8',
    },
  ).trim()
  test.after(() => {
    execFileSync('docker', ['stop', '--time', '5', container])
  })
  const address = execFileSync('docker', ['port', container, '5432/tcp'], { encoding: 'utf8' }).trim()
  if (!/^127\.0\.0\.1:\d+$/.test(address)) throw Error('Expected private PostgreSQL port')
  const command = (...argList: string[]) => ['exec', '-i', container, ...argList]
  for (let i = 0; i < 80; i++) {
    const check = spawnSync('docker', command('pg_isready', '-h', '127.0.0.1', '-U', 'postgres'))
    if (check.error) throw check.error
    if (check.status === 0) break
    await delay(250)
  }
  const base = 'postgresql://postgres:' + password + '@' + address + '/'
  execFileSync('docker', command('createdb', '-U', 'postgres', 'source'))
  const restore = async (file: string) => {
    const dump = execFileSync(
      'docker',
      command('pg_dump', '-U', 'postgres', '--format=custom', 'source'),
    )
    await writeFile(file, dump, { mode: 0o600, flag: 'wx' })
    execFileSync('docker', command('createdb', '-U', 'postgres', 'recovered'))
    execFileSync(
      'docker',
      command(
        'pg_restore',
        '-U',
        'postgres',
        '--exit-on-error',
        '--single-transaction',
        '--no-owner',
        '--no-acl',
        '-d',
        'recovered',
      ),
      { input: await readFile(file) },
    )
    return base + 'recovered'
  }
  return { source: base + 'source', restore }
}
