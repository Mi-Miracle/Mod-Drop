// 🖥 Відкрити панель окремим вікном-застосунком (Edge / Chrome у режимі --app: без вкладок і адресного рядка),
// як встановлений застосунок. Немає такого браузера — відкриваємо звичайним.
const fs = require('fs'), path = require('path'), { spawn, exec } = require('child_process');
function appBrowser() {
  const env = process.env;
  if (process.platform === 'win32') {
    const pf = env.ProgramFiles || 'C:\\Program Files', pf86 = env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', la = env.LOCALAPPDATA || '';
    return [path.join(pf86, 'Microsoft\\Edge\\Application\\msedge.exe'), path.join(pf, 'Microsoft\\Edge\\Application\\msedge.exe'),
      path.join(pf, 'Google\\Chrome\\Application\\chrome.exe'), path.join(pf86, 'Google\\Chrome\\Application\\chrome.exe'), la && path.join(la, 'Google\\Chrome\\Application\\chrome.exe')]
      .find(p => p && fs.existsSync(p)) || null;
  }
  if (process.platform === 'darwin') return ['/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p)) || null;
  return ['/usr/bin/microsoft-edge', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p)) || null;
}
function openPlain(url) {
  const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, () => {});
}
function openApp(url, asApp = true) {
  if (!/^https?:\/\/[\w.:-]+(\/[\w\-./?=&#%]*)?$/.test(url)) return;
  const exe = asApp && appBrowser();
  if (!exe) return openPlain(url);
  try { const c = spawn(exe, ['--app=' + url, '--window-size=1440,960'], { detached: true, stdio: 'ignore', windowsHide: false }); c.on('error', () => openPlain(url)); c.unref(); }
  catch { openPlain(url); }
}
module.exports = { openApp, appBrowser };
