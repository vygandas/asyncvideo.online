import assert from 'node:assert/strict'
import test from 'node:test'
import { createRailwayContext, project, RAILWAY_GRAPH_VERSION, validateGraph } from 'railway/iac'
import railway from './railway.ts'
test('Railway graph connects API and workers to shared storage and Postgres', async () => {
  process.env.ASYNCVIDEO_IMAGE = 'ghcr.io/example/asyncvideo:v0.1.0'
  const spec = await railway(createRailwayContext(), project)
  const resourceList = spec.resources?.flat() ?? []
  assert.deepEqual(
    validateGraph({
      version: RAILWAY_GRAPH_VERSION,
      project: { name: spec.name },
      resources: resourceList,
      environments: [{ name: 'production' }],
      edges: [],
    }),
    [],
  )
  assert.deepEqual(resourceList.map((item) => item.address).sort(), [
    'bucket.media',
    'database.Postgres',
    'service.api',
    'service.worker',
  ])
  const servicesList = resourceList.filter((item) => item.type === 'service')
  for (const item of servicesList) {
    assert.equal(item.source?.image, process.env.ASYNCVIDEO_IMAGE)
    const env = item.variables
    assert.deepEqual(env?.DATABASE_URL, {
      type: 'reference',
      resource: 'database.Postgres',
      output: 'DATABASE_URL',
    })
    assert.deepEqual(env?.S3_BUCKET, { type: 'reference', resource: 'bucket.media', output: 'BUCKET' })
    if (item.name === 'api') {
      assert.equal(item.deploy?.healthcheckPath, '/health')
      assert.ok(env?.ADMIN_PASSWORD)
    }
    if (item.name === 'worker') {
      assert.equal(env?.ADMIN_PASSWORD, undefined)
      assert.equal(item.networking, undefined)
      assert.equal(item.deploy?.startCommand, 'node --import tsx apps/worker/src/main.ts')
    }
  }
})
