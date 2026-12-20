const { setTimeout: delay } = require('node:timers/promises')

const createCaptureWindow = (window, send) => {
  let isConcealed = false
  let isRequested = false
  let isPaused = false

  const restore = () => {
    if (window.isDestroyed()) return
    if (window.isMinimized()) window.restore()
    window.show()
    window.focus()
  }
  const hide = async () => {
    if (!isConcealed || !window.isVisible()) return
    window.hide()
    await delay(350)
    if (window.isVisible()) throw Error('Could not hide the recorder')
  }
  const begin = async (id) => {
    isConcealed = id.startsWith('screen:') || process.env.XDG_SESSION_TYPE === 'wayland'
    await hide()
  }
  const request = () => {
    if (isConcealed && !isPaused) {
      isRequested = true
      send('reveal')
      return
    }
    restore()
    send('show')
  }
  const update = async (state) => {
    if (!isConcealed) return
    isPaused = state === 'paused'
    if (state === 'idle') {
      isRequested = false
      isConcealed = false
      restore()
      return
    }
    if (isPaused && isRequested) {
      isRequested = false
      restore()
      return
    }
    if (state === 'recording') {
      await hide()
      if (isRequested) send('reveal')
    }
  }
  const isRecorder = (source) =>
    source.id.startsWith('window:') &&
    source.id.split(':')[1] === window.getMediaSourceId().split(':')[1]

  return { begin, update, request, isRecorder, isConcealed: () => isConcealed }
}
module.exports = { createCaptureWindow }
