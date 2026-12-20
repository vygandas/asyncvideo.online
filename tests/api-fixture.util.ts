import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'

export const startTestApi = (env: NodeJS.ProcessEnv, workerCount = 2) => {
  const origin = env.PUBLIC_URL
  if (!origin?.startsWith('http://127.0.0.1:')) throw Error('Use an isolated test API')
  const start = (name: 'api' | 'worker') =>
    spawn(process.execPath, ['--import', 'tsx', 'apps/' + name + '/src/main.ts'], {
      env,
      stdio: ['ignore', 'ignore', 'inherit'],
    })
  const terminate = async (child: ChildProcess) => {
    if (child.exitCode !== null || child.signalCode !== null) return
    child.kill('SIGTERM')
    await once(child, 'exit')
  }
  const api = start('api')
  const workerList: ChildProcess[] = []
  const startWorkers = () => {
    assert.equal(workerList.length, 0)
    for (let i = 0; i < workerCount; i++) workerList.push(start('worker'))
  }
  startWorkers()
  const stopWorkers = async () => {
    await Promise.all(workerList.map(terminate))
    workerList.length = 0
  }
  const stop = async () => {
    await Promise.all([terminate(api), stopWorkers()])
  }
  const waitUntilReady = async () => {
    for (let i = 0; i < 60; i++) {
      if ([api, ...workerList].some((child) => child.exitCode !== null || child.signalCode !== null))
        throw Error('A server process stopped during startup')
      try {
        if ((await fetch(origin + '/health')).ok) return
      } catch (error) {
        if (!(
          error instanceof TypeError &&
          error.cause instanceof Error &&
          'code' in error.cause &&
          error.cause.code === 'ECONNREFUSED'
        ))
          throw error
      }
      await delay(200)
    }

    throw Error('API did not start')
  }
  const request = async (
    path: string,
    method = 'GET',
    auth = '',
    data?: unknown,
    status = method === 'POST' ? 201 : 200,
  ) => {
    const isBinary = Buffer.isBuffer(data)
    const response = await fetch(origin + '/api/' + path, {
      method,
      headers: {
        ...(auth.startsWith('av_') ? { Authorization: 'Bearer ' + auth } : auth ? { Cookie: auth } : {}),
        ...(data ? { 'Content-Type': isBinary ? 'application/octet-stream' : 'application/json' } : {}),
      },
      body: isBinary ? new Uint8Array(data) : JSON.stringify(data),
    })
    if (response.status !== status)
      assert.fail(
        method +
          ' ' +
          path +
          ' returned ' +
          response.status +
          ' expected ' +
          status +
          ' ' +
          (await response.text()).slice(0, 200),
      )
    return response
  }

  return { request, stop, waitUntilReady, startWorkers, stopWorkers }
}
