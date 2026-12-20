import { bucket, defineRailway, image, postgres, project, ref, service } from 'railway/iac'

export default defineRailway(({ shared }) => {
  const imageName = process.env.ASYNCVIDEO_IMAGE
  if (!imageName)
    throw new Error('Set ASYNCVIDEO_IMAGE to the published server image including its tag.')
  const source = image(imageName)
  const db = postgres('Postgres')
  const media = bucket('media', { region: 'iad' })
  const env = {
    DATABASE_URL: db.env.DATABASE_URL,
    S3_BUCKET: ref(media, 'BUCKET'),
    S3_ENDPOINT: ref(media, 'ENDPOINT'),
    AWS_REGION: ref(media, 'REGION'),
    AWS_ACCESS_KEY_ID: ref(media, 'ACCESS_KEY_ID'),
    AWS_SECRET_ACCESS_KEY: ref(media, 'SECRET_ACCESS_KEY'),
  }
  const api = service('api', {
    source,
    healthcheck: '/health',
    env: {
      ...env,
      PORT: '3080',
      HOST: '::',
      PROXY_HOPS: '1',
      ADMIN_EMAIL: shared.ADMIN_EMAIL,
      ADMIN_PASSWORD: shared.ADMIN_PASSWORD,
    },
  })
  const worker = service('worker', { source, start: 'node --import tsx apps/worker/src/main.ts', env })
  return project('asyncvideo', { resources: [api, worker, db, media] })
})
