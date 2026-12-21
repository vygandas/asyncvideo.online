const { readFeed, releaseVersion } = require('./src/release-manifest.cjs')

const requireSetting = (env, name) => {
  const value = env[name]?.trim()
  if (!value) throw Error('Missing release setting ' + name)
  return value
}

const releaseConfig = (env, platform) => {
  const version = releaseVersion(env.GITHUB_REF_NAME)
  const setting = (name) => requireSetting(env, name)
  const updateFeed = readFeed(setting('GITHUB_REPOSITORY'), setting('UPDATE_PUBLIC_KEY'))
  const [owner, repo] = updateFeed.repository.split('/')
  const config = {
    extraMetadata: { version, updateFeed },
    publish: { provider: 'github', owner, repo },
    forceCodeSigning: platform !== 'linux',
  }
  if (platform === 'linux') return config
  if (platform === 'darwin') {
    for (const name of [
      'CSC_LINK',
      'CSC_KEY_PASSWORD',
      'APPLE_ID',
      'APPLE_APP_SPECIFIC_PASSWORD',
      'APPLE_TEAM_ID',
    ])
      setting(name)
    return {
      ...config,
      mac: {
        artifactName: 'Asyncvideo-${version}-${arch}.${ext}',
        hardenedRuntime: true,
        notarize: true,
        target: ['dmg', 'zip'].map((target) => ({ target, arch: ['x64', 'arm64'] })),
      },
      dmg: { sign: true, writeUpdateInfo: false },
    }
  }
  if (platform !== 'win32') throw Error('Unsupported release target')
  for (const name of ['AZURE_TENANT_ID', 'AZURE_CLIENT_ID']) setting(name)
  const endpoint = setting('AZURE_ENDPOINT')
  const url = URL.parse(endpoint)
  if (url?.protocol !== 'https:' || (endpoint !== url.origin && endpoint !== url.origin + '/'))
    throw Error('AZURE_ENDPOINT must be an HTTPS origin')
  return {
    ...config,
    win: {
      artifactName: 'Asyncvideo-${version}.${ext}',
      verifyUpdateCodeSignature: true,
      azureSignOptions: {
        endpoint,
        codeSigningAccountName: setting('AZURE_ACCOUNT'),
        certificateProfileName: setting('AZURE_PROFILE'),
        publisherName: setting('WIN_PUBLISHER_NAME'),
      },
    },
  }
}

module.exports = { releaseConfig }
