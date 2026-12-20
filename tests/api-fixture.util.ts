import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'

export const startTestApi = (env: NodeJS.ProcessEnv, workerCount = 2) => {
  const origin = env.PUBLIC_URL
  if (!origin?.startsWith('http://127.0.0.1:')) throw Error('Use an isolated test API')
  const childList = ['api', ...Array.from({ length: workerCount }, () => 'worker')].map((name) =>
    spawn(process.execPath, ['--import', 'tsx', 'apps/' + name + '/src/main.ts'], {
      env,
      stdio: ['ignore', 'ignore', 'inherit'],
    }),
  )

  const stop = async () => {
    await Promise.all(
      childList.map(async (child) => {
        if (child.exitCode === null && child.signalCode === null) {
          child.kill('SIGTERM')
          await once(child, 'exit')
        }
      }),
    )
  }
  const waitUntilReady = async () => {
    for (let i = 0; i < 60; i++) {
      if (childList.some((child) => child.exitCode !== null || child.signalCode !== null))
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

  return { request, stop, waitUntilReady }
}
