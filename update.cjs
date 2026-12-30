// Tells you when there is a new Heer. Once a day it asks GitHub for the newest version number; nothing about you is sent.
const { app, Notification, shell } = require('electron');
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), { spawn } = require('child_process');
const API = 'https://api.github.com/repos/md-Amirhamja/Heer/releases/latest', PAGE = 'https://github.com/md-Amirhamja/Heer/releases/';
const FILE = () => path.join(app.getPath('userData'), 'update.json');
let st = { auto: true, told: '' }, found = null, tell = () => {}, keep = null;
const save = () => { try { fs.writeFileSync(FILE(), JSON.stringify(st)); } catch {} };
/** Is version a newer than b? "1.10.0" is newer than "1.9.2". */
const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const END = { win32: /-win-x64\.exe$/, darwin: /-mac-arm64\.dmg$/, linux: /-linux-x86_64\.AppImage$/ };
/** The newest release, but only when the file for this computer is there and can be checked. */
function read(j, system = process.platform) {
  const v = /^v?(\d+\.\d+\.\d+)$/.exec(j?.tag_name || '')?.[1], ours = u => String(u).toLowerCase().startsWith(PAGE.toLowerCase()); if (!v || j.draft || j.prerelease || !ours(j.html_url)) return null;
  const f = (j.assets || []).find(a => END[system]?.test(a.name) && a.state !== 'starter' && ours(a.browser_download_url) && /^sha256:[0-9a-f]{64}$/.test(a.digest || '')); return f ? { version: v, url: j.html_url, file: f.browser_download_url, name: path.basename(f.name), size: f.size, sha: f.digest.slice(7) } : null;
}
async function check() {
  if (!st.auto) return; let r; try { const a = await fetch(API, { headers: { accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) }); if (!a.ok) return; r = read(await a.json()); } catch { return; }
  if (!r || !newer(r.version, app.getVersion())) return; found = r; tell(r); if (st.told === r.version) return; st.told = r.version; save();
  if (Notification.isSupported()) { keep = new Notification({ title: `Heer ${r.version} is here`, body: 'Click once to update. Your chats and memories stay.' }); keep.on('click', get); keep.show(); }
}
/** One click: download, check that every byte is right, put the new Heer in place of the old one, start again. */
let busy = false; const say = t => tell(found, t);
async function get() {
  if (!found || busy) return; const f = found, page = () => shell.openExternal(f.url); if (!app.isPackaged) return page(); busy = true;
  try {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heer-update-')), to = path.join(dir, f.name), r = await fetch(f.file); if (!r.ok) throw new Error('download'); const h = crypto.createHash('sha256'), out = fs.createWriteStream(to); let n = 0, was = -1;
    for await (const c of r.body) { h.update(c); n += c.length; if (!out.write(c)) await new Promise(k => out.once('drain', k)); const p = Math.floor(n / f.size * 100); if (p !== was) say(`Getting Heer ${f.version}: ${was = p}%`); } await new Promise((ok, no) => out.end(e => e ? no(e) : ok()));
    if (h.digest('hex') !== f.sha) throw new Error('the file did not arrive whole'); say('Installing. Heer starts again by herself.'); place(to, dir); setTimeout(() => app.quit(), 700);
  } catch (e) { busy = false; say(''); if (Notification.isSupported()) new Notification({ title: 'The update did not work by itself', body: 'I opened the download page. Take the file for your computer there.' }).show(); page(); }
}
const free = (cmd, args, env) => spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true, env: { ...process.env, ...env } }).unref();
function place(file, dir) {
  if (process.platform === 'win32') return free(file, ['/S', '--updated', '--force-run']);
  if (process.platform === 'linux') { const now = process.env.APPIMAGE; if (!now) throw new Error('not an AppImage'); fs.accessSync(path.dirname(now), fs.constants.W_OK); const next = now + '.new'; fs.copyFileSync(file, next); fs.chmodSync(next, 0o755); fs.renameSync(next, now); return free('/bin/sh', ['-c', 'while kill -0 "$OLD" 2>/dev/null; do sleep 0.5; done; rm -rf "$DIR"; exec "$APP"'], { OLD: String(process.pid), APP: now, DIR: dir }); }
  const here = path.resolve(process.execPath, '../../..'); if (!here.endsWith('.app') || here.startsWith('/Volumes/') || here.includes('/AppTranslocation/')) throw new Error('not installed'); fs.accessSync(path.dirname(here), fs.constants.W_OK);
  // The old app is kept until the new one is in place.
  free('/bin/bash', ['-c', MAC], { OLD: String(process.pid), APP: here, DMG: file, DIR: dir });
}
const MAC = `while kill -0 "$OLD" 2>/dev/null; do sleep 0.5; done
M="$DIR/disk"; mkdir "$M" && hdiutil attach "$DMG" -nobrowse -readonly -mountpoint "$M" >/dev/null && ditto "$M/Heer.app" "$APP.new" && codesign --verify "$APP.new" && mv "$APP" "$DIR/old.app" && { mv "$APP.new" "$APP" || mv "$DIR/old.app" "$APP"; }
hdiutil detach "$M" >/dev/null 2>&1; rm -rf "$APP.new"; open "$APP"; rm -rf "$DIR"`;
exports.start = f => { tell = f; try { st = { ...st, ...JSON.parse(fs.readFileSync(FILE(), 'utf8')) }; } catch {} setTimeout(check, 45000); setInterval(check, 12 * 3600e3); };
exports.auto = on => { if (on === undefined) return st.auto; st.auto = !!on; save(); if (on) check(); };
exports.found = () => found; exports.get = get; exports.newer = newer; exports.read = read; exports.MAC = MAC; exports.place = place;
