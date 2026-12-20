const { Provider } = require('electron-updater')
const { readManifest } = require('./release-manifest.cjs')

class ReleaseProvider extends Provider {
  constructor({ feed }, _updater, runtime) {
    super(runtime)
    this.feed = feed
    this.root = 'https://github.com/' + feed.repository + '/releases/'
  }
  async getLatestVersion() {
    const result = await fetch(this.root + 'latest/download/updates.json', {
      signal: AbortSignal.timeout(30000),
      credentials: 'omit',
    })
    if (!result.ok) throw Error('Release manifest unavailable')
    return readManifest(await result.text(), this.feed)
  }
  resolveFiles({ version, files }) {
    return files.map((info) => ({
      info,
      url: new URL(this.root + 'download/v' + version + '/' + info.url),
    }))
  }
}

module.exports = { ReleaseProvider }
