const {app, dialog} = require('electron');
const {readFile} = require('node:fs/promises');
const path = require('node:path');

// On Intel laptops, avoid a blank accelerated surface on older graphics drivers.
// Apply before Electron initializes Chromium. Keep the native arm64 path.
if (process.arch === 'x64') app.disableHardwareAcceleration();

exports.plannerDocument = async function plannerDocument() {
  const html = await readFile(path.join(__dirname, 'app', 'index.html'));
  return new Response(html, {headers: {'Content-Type': 'text/html; charset=utf-8'}});
};

exports.openPlanner = async function openPlanner(window, url, notify) {
  while (!window.isDestroyed()) {
    let code = 'LOAD';
    try {
      await window.loadURL(url);
      if (window.isDestroyed()) return;
      code = 'UI';
      const ready = await window.webContents.executeJavaScript(
        "Boolean(document.querySelector('.pw-tab.current') && typeof render === 'function')"
      );
      if (!ready) throw new Error('Planner did not initialize');
      window.show();
      notify();
      return;
    } catch {
      if (window.isDestroyed()) return;
      const ru = app.getLocale().startsWith('ru');
      const {response} = await dialog.showMessageBox({
        type: 'error', title: 'Path',
        message: ru ? 'Не удалось открыть интерфейс Path.' : 'Path could not open the planner.',
        detail: 'Path · ' + app.getVersion() + ' · macOS ' + process.arch + ' · ' + code,
        buttons: ru ? ['Повторить', 'Закрыть'] : ['Retry', 'Close'], cancelId: 1
      });
      if (response !== 0) { if (!window.isDestroyed()) window.close(); return; }
    }
  }
};
