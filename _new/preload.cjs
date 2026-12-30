const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('heer', { token: ipcRenderer.sendSync('token'), show: () => ipcRenderer.send('show'), system: process.platform, pet: what => ipcRenderer.invoke('pet', String(what)), onPet: f => ipcRenderer.on('pet-on', (_, on) => f(!!on)), allow: what => ipcRenderer.invoke('allow', String(what)) });
