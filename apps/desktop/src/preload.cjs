const { contextBridge, ipcRenderer } = require('electron')
const invoke =
  (name) =>
  (...argumentList) =>
    ipcRenderer.invoke(name, ...argumentList)
contextBridge.exposeInMainWorld('recorder', {
  state: invoke('state'),
  connect: invoke('connect'),
  disconnect: invoke('disconnect'),
  request: invoke('request'),
  readAsset: invoke('readAsset'),
  downloadSource: invoke('downloadSource'),
  copy: invoke('copy'),
  open: invoke('open'),
  preferences: invoke('preferences'),
  configure: invoke('configure'),
  recording: invoke('recording'),
  transcribe: invoke('transcribe'),
  sources: invoke('sources'),
  choose: (id) => ipcRenderer.send('choose', id),
  onShortcut(listener) {
    const handler = (_, command) => listener(command)
    ipcRenderer.on('shortcut', handler)
    return () => ipcRenderer.removeListener('shortcut', handler)
  },
})
