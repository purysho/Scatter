const { contextBridge, shell } = require('electron');
contextBridge.exposeInMainWorld('scatterDesktop', {
  platform: process.platform,
  openExternal: (url) => { if (/^https:\/\//.test(url)) return shell.openExternal(url); return Promise.resolve(); }
});
