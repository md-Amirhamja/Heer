// Tells you when there is a new Heer. Once a day it asks GitHub for the newest version number; nothing about you is sent.
const { app, Notification, shell } = require('electron');
const fs = require('fs'), path = require('path');
const API = 'https://api.github.com/repos/md-Amirhamja/Heer/releases/latest', PAGE = 'https://github.com/md-Amirhamja/Heer/releases/';
const FILE = () => path.join(app.getPath('userData'), 'update.json');
let st = { auto: true, told: '' }, found = null, tell = () => {}, keep = null;
const save = () => { try { fs.writeFileSync(FILE(), JSON.stringify(st)); } catch {} };
/** Is version a newer than b? "1.10.0" is newer than "1.9.2". */
const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
function read(j) { const v = /^v?(\d+\.\d+\.\d+)$/.exec(j?.tag_name || '')?.[1]; return v && !j.draft && !j.prerelease && String(j.html_url).toLowerCase().startsWith(PAGE.toLowerCase()) ? { version: v, url: j.html_url } : null; }
async function check() {
  if (!st.auto) return; let r; try { const a = await fetch(API, { headers: { accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) }); if (!a.ok) return; r = read(await a.json()); } catch { return; }
  if (!r || !newer(r.version, app.getVersion())) return; found = r; tell(r); if (st.told === r.version) return; st.told = r.version; save();
  if (Notification.isSupported()) { keep = new Notification({ title: `Heer ${r.version} is here`, body: 'Click to get the new version. Your chats and memories stay.' }); keep.on('click', get); keep.show(); }
}
const get = () => { if (found) shell.openExternal(found.url); };
exports.start = f => { tell = f; try { st = { ...st, ...JSON.parse(fs.readFileSync(FILE(), 'utf8')) }; } catch {} setTimeout(check, 45000); setInterval(check, 12 * 3600e3); };
exports.auto = on => { if (on === undefined) return st.auto; st.auto = !!on; save(); if (on) check(); };
exports.found = () => found; exports.get = get; exports.newer = newer; exports.read = read;
