// Only the trusted planner main frame can operate its own window.
function installWindowControls(ipc, trusted) {
  ipc.handle('path:caption', (event, action) => {
    if (!trusted(event)) throw Error('Window request denied');
    const window = require('electron').BrowserWindow.fromWebContents(event.sender);
    if (!window || window.isDestroyed()) return false;
    switch (action) {
      case 'minimize': window.minimize(); break;
      case 'maximize': window.isMaximized() ? window.unmaximize() : window.maximize(); break;
      case 'close': window.close(); return false;
      case 'state': break;
      default: throw Error('Unknown window action');
    }
    return window.isMaximized();
  });
}
function watchWindowSize(window) {
  if (process.platform === 'win32') window.setMenu(null);
  const update = () => window.webContents.send('path:caption-state', window.isMaximized());
  window.on('maximize', update);
  window.on('unmaximize', update);
}
module.exports = {installWindowControls, watchWindowSize};
