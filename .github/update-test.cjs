// After building: does "one click" really put the new Heer in place of an old one and start her? Runs on real Windows, macOS and Linux.
const fs = require('fs'), os = require('os'), path = require('path'), M = require('module'), { execFileSync } = require('child_process');
const load = M._load; M._load = (n, ...a) => n === 'electron' ? { app: { getVersion: () => '0.0.1', getPath: () => os.tmpdir(), isPackaged: true }, shell: {}, Notification: {} } : load(n, ...a);
const update = require('../update.cjs'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'up-')), dist = path.resolve('dist'), wait = ms => new Promise(r => setTimeout(r, ms));
const pick = e => path.join(dist, fs.readdirSync(dist).find(f => e.test(f))); process.env.HEER_HOME = path.join(dir, 'home'); fs.mkdirSync(process.env.HEER_HOME);
(async () => {
  const file = path.join(dir, 'new'), hold = path.join(dir, 'app'); fs.mkdirSync(hold); let check;
  if (process.platform === 'darwin') {
    const app = path.join(hold, 'Heer.app'); execFileSync('ditto', [path.join(dist, 'mac-arm64/Heer.app'), app]); fs.writeFileSync(path.join(app, 'OLD'), 'x'); const d = path.join(dir, 'w'); fs.mkdirSync(d); fs.copyFileSync(pick(/\.dmg$/), file + '.dmg');
    Object.defineProperty(process, 'execPath', { value: path.join(app, 'Contents/MacOS/Heer') }); Object.defineProperty(process, 'pid', { value: 999999 }); update.place(file + '.dmg', d); check = () => !fs.existsSync(path.join(app, 'OLD')) && fs.existsSync(path.join(app, 'Contents/MacOS/Heer')) && !fs.existsSync(d);
  } else if (process.platform === 'linux') {
    const app = path.join(hold, 'Heer.AppImage'); fs.writeFileSync(app, 'old'); process.env.APPIMAGE = app; process.env.APPIMAGE_EXTRACT_AND_RUN = '1'; Object.defineProperty(process, 'pid', { value: 999999 }); const d = path.join(dir, 'w'); fs.mkdirSync(d); update.place(pick(/\.AppImage$/), d); check = () => fs.statSync(app).size > 1e6;
  } else { update.place(pick(/\.exe$/), dir); check = () => fs.existsSync(path.join(process.env.LOCALAPPDATA, 'Programs/Heer/Heer.exe')); }
  let who; for (let i = 0; i < 90; i++) { await wait(2000); try { who = await (await fetch('http://127.0.0.1:43117/who')).json(); } catch {} if (who && check()) break; }
  console.log('in place:', check(), 'answers:', who); process.exit(check() && who?.app === 'heer' ? 0 : 1);
})();
