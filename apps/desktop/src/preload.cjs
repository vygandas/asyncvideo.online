const { contextBridge, ipcRenderer } = require('electron')
const invoke =
  (name) =>
  (...args) =>
    ipcRenderer.invoke(name, ...args)
contextBridge.exposeInMainWorld('recorder', {
  state: invoke('state'),
  connect: invoke('connect'),
  disconnect: invoke('disconnect'),
  request: invoke('request'),
  copy: invoke('copy'),
  open: invoke('open'),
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
