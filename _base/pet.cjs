// The cat's window: small, see-through, always on top, and never in the way of the keyboard.
const { BrowserWindow, Menu, ipcMain, screen, app } = require('electron');
const fs = require('fs'), path = require('path');
const SIZES = { small: 84, medium: 130, big: 240 }, ORDER = Object.keys(SIZES); // small is like a Dock icon
let W = SIZES.small, H = Math.round(W * 230 / 240); const m = n => Math.round(n * W / 240);
const FILE = () => path.join(app.getPath('userData'), 'pet.json');
let w = null, st = { on: false }, off = null, open = () => {}, changed = () => {}, state = 'done';
const save = () => { try { fs.writeFileSync(FILE(), JSON.stringify(st)); } catch {} };
const area = (x, y) => screen.getDisplayNearestPoint({ x: Math.round(x + W / 2), y: Math.round(y + H / 2) }).workArea;
function put(x, y) { const a = area(x, y); st.x = Math.round(Math.max(a.x - m(30), Math.min(a.x + a.width - W + m(30), x))); st.y = Math.round(Math.max(a.y - m(20), Math.min(a.y + a.height - H + m(18), y))); w.setBounds({ x: st.x, y: st.y, width: W, height: H }); }
function show() {
  if (w) return; const a = screen.getPrimaryDisplay().workArea; if (st.x == null) { st.x = a.x + a.width - W - 40; st.y = a.y + a.height - H + m(18); }
  w = new BrowserWindow({ width: W, height: H, x: st.x, y: st.y, title: "Heer's cat", frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, focusable: false, show: false, ...(process.platform === 'darwin' ? { type: 'panel' } : {}), webPreferences: { preload: path.join(__dirname, 'petpreload.cjs'), backgroundThrottling: false } });
  w.setAlwaysOnTop(true, 'floating'); if (process.platform === 'darwin') w.setVisibleOnAllWorkspaces(true, { skipTransformProcessType: true });
  if (process.platform !== 'linux') w.setIgnoreMouseEvents(true, { forward: true }); // Linux cannot pass clicks through and still notice the mouse
  w.webContents.on('will-navigate', e => e.preventDefault()); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.on('closed', () => { w = null; });
  w.once('ready-to-show', () => { put(st.x, st.y); w.showInactive(); w.webContents.send('pet', state === 'work' ? 'work' : 'hello'); }); w.loadFile(path.join(__dirname, 'public', 'pet.html'));
}
/** Keeps her feet where they are while she grows or shrinks. */
function size(s) {
  if (s === 'bigger' || s === 'smaller') s = ORDER[Math.max(0, Math.min(2, ORDER.indexOf(st.size) + (s === 'bigger' ? 1 : -1)))]; if (!SIZES[s]) return;
  const x = st.x + W / 2, y = st.y + H * .885; st.size = s; W = SIZES[s]; H = Math.round(W * 230 / 240); if (w) { put(x - W / 2, y - H * .885); w.webContents.send('pet', 'hello'); } else st.x = undefined; save();
}
function set(on) { st.on = !!on; save(); if (on) show(); else if (w) { w.destroy(); w = null; } changed(st.on); return st.on; }
const mine = f => (e, ...a) => { if (w && e.sender === w.webContents) return f(...a); };
exports.start = (o, c) => {
  open = o; changed = c; try { st = { on: false, ...JSON.parse(fs.readFileSync(FILE(), 'utf8')) }; } catch {}
  if (!SIZES[st.size]) { if (st.x != null) { st.x += 120 - W / 2; st.y += 203 - H * .885; } st.size = 'small'; } W = SIZES[st.size]; H = Math.round(W * 230 / 240);
  ipcMain.on('pet:tap', mine(() => open())); ipcMain.on('pet:over', mine(on => { if (process.platform !== 'linux') w.setIgnoreMouseEvents(!on, { forward: true }); }));
  ipcMain.on('pet:move', mine(dx => { if (Math.abs(+dx) < 60) put(st.x + +dx, st.y); })); ipcMain.handle('pet:edge', mine(d => { const a = area(st.x, st.y); return d < 0 ? st.x <= a.x - m(20) : st.x >= a.x + a.width - W + m(20); }));
  ipcMain.on('pet:grab', mine(() => { const c = screen.getCursorScreenPoint(); off = { x: c.x - st.x, y: c.y - st.y }; })); ipcMain.on('pet:drag', mine(() => { if (!off) return; const c = screen.getCursorScreenPoint(); put(c.x - off.x, c.y - off.y); })); ipcMain.on('pet:drop', mine(() => { off = null; save(); }));
  ipcMain.on('pet:menu', mine(() => Menu.buildFromTemplate([{ label: 'Open Heer', click: () => open() }, { label: 'Size', submenu: ORDER.map(s => ({ label: s[0].toUpperCase() + s.slice(1), type: 'radio', checked: st.size === s, click: () => size(s) })) }, { label: 'Hide the cat', click: () => set(false) }]).popup({ window: w })));
  screen.on('display-metrics-changed', () => w && put(st.x, st.y)); screen.on('display-removed', () => w && put(st.x, st.y)); if (st.on) show();
};
exports.set = set; exports.size = size; exports.isOn = () => st.on;
exports.say = s => { if (!['work', 'done'].includes(s)) return; state = s; if (w) w.webContents.send('pet', s); };
