const createUpdateController = (updater, isBusy, approve, changed) => {
  let phase = 'idle'
  let version = ''
  let lastCheck = 0
  updater.autoDownload = false
  updater.autoInstallOnAppQuit = false
  updater.allowDowngrade = false
  updater.allowPrerelease = false
  updater.disableDifferentialDownload = true
  updater.disableWebInstaller = true
  const read = () => ({ phase, version, isBusy: isBusy() })
  const status = (next) => {
    phase = next
    changed(read())
  }
  const fail = (error) => {
    console.error('Desktop update failed', error.message)
    status('failed')
  }
  updater.on('error', fail)
  const run = async (command) => {
    if (command === 'status') return read()
    if (isBusy()) throw Error('Finish recording and uploading first')
    try {
      if (command === 'check' && ['idle', 'failed', 'current'].includes(phase)) {
        lastCheck = Date.now()
        status('checking')
        const result = await updater.checkForUpdates()
        if (!result) throw Error('Updater unavailable')
        version = result.isUpdateAvailable ? result.updateInfo.version : ''
        return status(version ? 'available' : 'current')
      }
      if (command === 'download' && phase === 'available') {
        status('downloading')
        await updater.downloadUpdate()
        return status('ready')
      }
      if (command === 'install' && phase === 'ready') {
        if (!approve(version) || isBusy()) return
        status('installing')
        return updater.quitAndInstall()
      }
    } catch (error) {
      if (phase !== 'failed') fail(error)
      return
    }
    throw Error('Invalid update action')
  }
  const automatic = () => {
    if (
      !isBusy() &&
      Date.now() - lastCheck >= 12 * 3600000 &&
      ['idle', 'failed', 'current'].includes(phase)
    )
      void run('check').catch(fail)
  }
  return { read, run, automatic }
}
module.exports = { createUpdateController }
