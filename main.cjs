// The Heer window. Works the same on Windows, macOS and Linux.
const { app, BrowserWindow, Tray, Menu, ipcMain, systemPreferences, session, shell, nativeImage } = require('electron');
const { fork, spawn } = require('child_process');
const pet = require('./pet.cjs'), update = require('./update.cjs');
const fs = require('fs'), os = require('os'), path = require('path'), net = require('net');
app.setName('Heer');
if (!process.env.HEER_HOME) { // personal data: a chosen folder, else the normal place for app data
  const data = app.getPath('userData'), note = path.join(data, 'location.txt'); let at = '';
  try { at = fs.readFileSync(note, 'utf8').trim(); } catch {}
  process.env.HEER_HOME = at || (app.isPackaged ? data : __dirname);
}
const HOME = process.env.HEER_HOME, mac = process.platform === 'darwin';
let win, tray, server, brain, quitting = false, P, PORT;
const wait = ms => new Promise(r => setTimeout(r, ms));
const get = async (url, ms = 1200) => { try { return await (await fetch(url, { signal: AbortSignal.timeout(ms) })).json(); } catch { return null; } };
const free = p => new Promise(r => { const s = net.createServer(); s.once('error', () => r(false)); s.listen(p, '127.0.0.1', () => s.close(() => r(true))); });

if (!app.requestSingleInstanceLock()) app.quit(); else start();
async function start() {
  app.on('second-instance', openWin); app.on('activate', openWin); app.on('window-all-closed', () => {});
  app.on('before-quit', () => { quitting = true; for (const p of [server, brain]) try { p && p.kill(); } catch {} });
  await app.whenReady();
  // The folder may be on an external drive that is still waking up.
  for (let i = 0; i < 45 && !fs.existsSync(HOME) && HOME !== app.getPath('userData'); i++) await wait(2000);
  P = require('./paths.cjs'); PORT = +process.env.PORT || 43117; for (let i = 0; i < 20 && !(await free(PORT)); i++) PORT++;
  session.defaultSession.setPermissionRequestHandler((w, p, cb) => cb(['media', 'notifications'].includes(p) && new URL(w.getURL()).origin === `http://localhost:${PORT}`));
  keepBrain(); setInterval(keepBrain, 5000); keepServer();
  for (let i = 0; i < 80 && (await get(`http://127.0.0.1:${PORT}/who`))?.app !== 'heer'; i++) await wait(250);
  const icon = nativeImage.createFromPath(path.join(__dirname, 'public', 'tray.png'));
  tray = new Tray(icon); tray.setToolTip('Heer');
  const menu = () => Menu.buildFromTemplate([...(update.found() ? [{ label: `Update to Heer ${update.found().version}`, click: update.get }] : []), { label: 'Open Heer', click: openWin }, { label: 'Desktop cat', type: 'checkbox', checked: pet.isOn(), click: i => pet.set(i.checked) }, { label: 'Start at login', type: 'checkbox', checked: login(), click: i => login(i.checked) }, { label: 'Tell me about new versions', type: 'checkbox', checked: update.auto(), click: i => update.auto(i.checked) }, { type: 'separator' }, { label: 'Quit Heer', click: () => app.quit() }]);
  tray.on('click', openWin); tray.setContextMenu(menu());
  const old = path.join(os.homedir(), 'Library/LaunchAgents/local.lifeos.plist'); if (mac && fs.existsSync(old)) { fs.rmSync(old, { force: true }); login(true); tray.setContextMenu(menu()); }
  pet.start(openWin, on => { tray.setContextMenu(menu()); if (win) win.webContents.send('pet-on', on); }); tray.setContextMenu(menu());
  update.start((f, now) => { if (now === undefined) tray.setContextMenu(menu()); if (win) win.webContents.send('new-version', f.version, now || ''); }); tray.setContextMenu(menu());
  openWin();
}
function login(on) {
  if (process.platform === 'linux') {
    const f = path.join(os.homedir(), '.config/autostart/heer.desktop'); if (on === undefined) return fs.existsSync(f);
    if (!on) return fs.rmSync(f, { force: true }); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, `[Desktop Entry]\nType=Application\nName=Heer\nExec="${process.env.APPIMAGE || process.execPath}"\n`); return;
  }
  if (on === undefined) return app.getLoginItemSettings().openAtLogin; app.setLoginItemSettings({ openAtLogin: on });
}
function keepServer() {
  if (quitting) return; const log = fs.openSync(path.join(os.tmpdir(), 'heer-server.log'), 'a');
  server = fork(path.join(__dirname, 'server.js'), [], { cwd: __dirname, env: { ...process.env, HEER_HOME: HOME, PORT: String(PORT), ELECTRON_RUN_AS_NODE: '1' }, stdio: ['ignore', log, log, 'ipc'] });
  const mine = server; setTimeout(async () => { if (!quitting && server === mine && (await get(`http://127.0.0.1:${PORT}/who`, 4000))?.app !== 'heer') mine.kill('SIGKILL'); }, 40000); // stuck, for example behind a permission question: start her again
  server.on('exit', () => { if (!quitting) setTimeout(keepServer, 1500); }); server.on('error', () => {});
}
async function keepBrain() { // starts the offline brain, also if something else stops it
  if (quitting || (brain && brain.exitCode === null && brain.signalCode === null)) return; const exe = P.ollama(); if (!exe) return;
  try { await fetch('http://127.0.0.1:11434', { signal: AbortSignal.timeout(1500) }); return; } catch {}
  if (quitting) return; brain = spawn(exe, ['serve'], { env: { ...process.env, OLLAMA_KEEP_ALIVE: '-1', OLLAMA_FLASH_ATTENTION: '1' }, stdio: 'ignore', windowsHide: true }); brain.on('error', () => {});
}
function openWin() {
  if (!PORT) return; if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); if (mac) app.focus({ steal: true }); return; }
  win = new BrowserWindow({ width: 1180, height: 820, title: 'Heer', icon: path.join(__dirname, 'public', 'icon.png'), backgroundColor: '#07050f', autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.cjs'), backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } });
  win.loadURL(`http://localhost:${PORT}`);
  win.webContents.on('did-fail-load', (e, code, _, url, main) => { if (main && code !== -3 && !quitting) setTimeout(() => win && win.loadURL(`http://localhost:${PORT}`), 1500); }); // not ready yet
  // Links open in the normal browser. This window only ever shows Heer.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (new URL(url).origin !== `http://localhost:${PORT}`) e.preventDefault(); });
  win.on('close', e => { if (!quitting) { e.preventDefault(); win.hide(); } });
}
// The desktop cat: shown, hidden, asleep while Heer works.
const ours = e => !!e.senderFrame && new URL(e.senderFrame.url).origin === `http://localhost:${PORT}`;
ipcMain.handle('pet', (e, what) => { if (!ours(e)) return false; if (what === 'on' || what === 'off') return pet.set(what === 'on'); if (/^(bigger|smaller|small|medium|big)$/.test(what)) { if (!pet.isOn()) pet.set(true); pet.size(what); return true; } if (what === '?') return pet.isOn(); pet.say(what); return pet.isOn(); });
// Asking the computer itself for permission. Only these fixed places can be opened.
ipcMain.handle('allow', async (e, what) => {
  if (!e.senderFrame || new URL(e.senderFrame.url).origin !== `http://localhost:${PORT}`) return false;
  if (what === 'mic') return mac ? systemPreferences.askForMediaAccess('microphone').catch(() => false) : true;
  if (what === 'control?') return mac ? systemPreferences.isTrustedAccessibilityClient(false) : true;
  if (what === 'control') return mac ? systemPreferences.isTrustedAccessibilityClient(true) : true; // typing in other apps
  const page = { 'mic-settings': { darwin: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone', win32: 'ms-settings:privacy-microphone' }, files: { darwin: 'x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles' } }[what]?.[process.platform];
  if (page) await shell.openExternal(page).catch(() => {}); return !!page;
});
ipcMain.handle('new-version', (e, go) => { if (!ours(e)) return ''; if (go) update.get(); return update.found()?.version || ''; });
ipcMain.on('show', () => win && win.show());
ipcMain.on('token', e => { e.returnValue = e.senderFrame && new URL(e.senderFrame.url).origin === `http://localhost:${PORT}` ? process.env.HEER_TOKEN || '' : ''; });
