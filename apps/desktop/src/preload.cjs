const { contextBridge, ipcRenderer } = require('electron')
const invoke =
  (name) =>
  (...argumentList) =>
    ipcRenderer.invoke(name, ...argumentList)
const listen = (name) => (listener) => {
  const handler = (_, value) => listener(value)
  ipcRenderer.on(name, handler)
  return () => ipcRenderer.removeListener(name, handler)
}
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
  updateBusy: invoke('updateBusy'),
  captureWarning: invoke('captureWarning'),
  update: invoke('update'),
  onUpdate: listen('updateStatus'),
  recording: invoke('recording'),
  transcribe: invoke('transcribe'),
  sources: invoke('sources'),
  choose: (id) => ipcRenderer.send('choose', id),
  onShortcut: listen('shortcut'),
})
