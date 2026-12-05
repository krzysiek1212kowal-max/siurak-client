const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('siurak', {
  call: (name, arg) => ipcRenderer.invoke(name, arg),
  on: (channel, fn) => ipcRenderer.on(channel, (_e, data) => fn(data)),
});
