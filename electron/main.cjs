const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
const smoke = process.argv.includes('--smoke');
function createWindow() {
  const win = new BrowserWindow({
    width: 1400, height: 900, show: !smoke,
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'preload.cjs') }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) e.preventDefault(); });
  win.webContents.session.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  win.webContents.session.webRequest.onHeadersReceived((details, cb) => {
    cb({ responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': ["default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'"] } });
  });
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  if (smoke) { win.webContents.once('did-finish-load', () => { console.log('Scatter smoke: loaded'); app.quit(); }); setTimeout(() => app.quit(), 8000); }
  return win;
}
if (smoke) { app.whenReady().then(createWindow); }
else { app.whenReady().then(createWindow); app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); }); }
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
module.exports = { openExternal: (url) => shell.openExternal(url) };
