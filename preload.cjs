const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('heer', { token: ipcRenderer.sendSync('token'), show: () => ipcRenderer.send('show') });
