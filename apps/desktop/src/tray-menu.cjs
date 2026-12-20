const trayClick = (isRecordingScreen, show, openMenu) => {
  if (isRecordingScreen) return openMenu()
  show()
}
const trayMenu = (state, shortcut, { show, send, quit }, isRecordingScreen = false) => {
  const isIdle = state === 'idle'
  const isPaused = state === 'paused'
  const status = isIdle ? 'Ready' : isPaused ? 'Paused' : 'Recording'
  const title = 'Asyncvideo · ' + status
  const modifier = process.platform === 'darwin' ? '⌘' : 'Ctrl'
  const hint = shortcut ? '   ' + shortcut.replace('CommandOrControl', modifier) : ''
  const controlList = isIdle
    ? []
    : [
        { label: isPaused ? 'Resume' : 'Pause', click: () => send('pause') },
        { label: 'Stop and share', click: () => send('stop') },
      ]
  const showLabel = isRecordingScreen ? 'Pause and show recorder' : 'Show recorder'
  const itemList = [
    { label: title, enabled: false },
    { type: 'separator' },
    { label: showLabel + hint, click: show },
    ...controlList,
    { type: 'separator' },
    { label: 'Quit Asyncvideo', click: quit },
  ]
  return { title, itemList }
}
module.exports = { trayMenu, trayClick }
