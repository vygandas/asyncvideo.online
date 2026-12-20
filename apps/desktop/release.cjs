const { build } = require('electron-builder')
const { releaseConfig } = require('./release.config.cjs')

const buildRelease = (env, output) => {
  const config = releaseConfig(env, process.platform)
  if (output) config.directories = { output }
  return build({ projectDir: __dirname, config, publish: 'never' })
}

if (require.main === module)
  void buildRelease(process.env).catch((error) => {
    console.error('Desktop release failed', error.message)
    process.exitCode = 1
  })

module.exports = { buildRelease }
