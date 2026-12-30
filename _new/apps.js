// Finding and opening applications and websites on Windows, macOS and Linux.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFile, spawn } from 'child_process';
const MAC = process.platform === 'darwin', WIN = process.platform === 'win32', H = os.homedir();
const run = (c, a, o = {}) => new Promise((ok, no) => execFile(c, a, { timeout: 20000, windowsHide: true, maxBuffer: 2e7, ...o }, (e, out, err) => e ? no(new Error((err || e.message).trim().slice(0, 300))) : ok(out)));
/** Values go in through the environment, never into the script text. */
export const ps = (script, env = {}) => run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8;' + script], { env: { ...process.env, ...env } });
const away = (c, a) => new Promise((ok, no) => { const p = spawn(c, a, { detached: true, stdio: 'ignore' }); p.on('error', no); p.on('spawn', () => { p.unref(); ok(); }); });

let cache = { t: 0, L: [] };
export async function apps() {
  if (Date.now() - cache.t < 300000 && cache.L.length) return cache.L; let L = [];
  try {
    if (MAC) { for (const d of ['/Applications', path.join(H, 'Applications'), '/System/Applications', '/System/Applications/Utilities', '/System/Volumes/Preboot/Cryptexes/App/System/Applications']) { let N; try { N = fs.readdirSync(d); } catch { continue; } for (const n of N) { const f = path.join(d, n); if (n.endsWith('.app')) L.push({ name: n.slice(0, -4), file: f }); else if (!n.startsWith('.') && d !== '/System/Applications') try { for (const m of fs.readdirSync(f)) if (m.endsWith('.app') && !/uninstall/i.test(m)) L.push({ name: m.slice(0, -4), file: path.join(f, m) }); } catch {} } } }
    else if (WIN) L = [].concat(JSON.parse(await ps('Get-StartApps | Select-Object Name,AppID | ConvertTo-Json -Compress') || '[]')).map(x => ({ name: x.Name, id: x.AppID })).filter(x => !/uninstall|readme|https?:/i.test(x.name + x.id));
    else for (const d of ['/usr/share/applications', '/usr/local/share/applications', path.join(H, '.local/share/applications'), '/var/lib/flatpak/exports/share/applications', path.join(H, '.local/share/flatpak/exports/share/applications'), '/var/lib/snapd/desktop/applications']) { let N; try { N = fs.readdirSync(d); } catch { continue; } for (const n of N) if (n.endsWith('.desktop')) try { const t = fs.readFileSync(path.join(d, n), 'utf8').split(/\n\[/)[0], g = k => new RegExp('^' + k + '=(.*)$', 'm').exec(t)?.[1]; if (g('NoDisplay') !== 'true' && g('Name')) L.push({ name: g('Name'), file: path.join(d, n), exec: g('Exec') }); } catch {} }
  } catch {}
  cache = { t: Date.now(), L: [...new Map(L.map(x => [x.name.toLowerCase(), x])).values()] }; return cache.L;
}
const ALIAS = { chrome: ['google chrome', 'chromium'], 'vs code': ['visual studio code'], vscode: ['visual studio code'], code: ['visual studio code'], word: ['microsoft word', 'word', 'libreoffice writer'], 'ms word': ['microsoft word', 'word'], excel: ['microsoft excel', 'excel', 'libreoffice calc'], powerpoint: ['microsoft powerpoint', 'powerpoint', 'libreoffice impress'], edge: ['microsoft edge'], teams: ['microsoft teams'], settings: ['system settings', 'settings', 'system preferences'], 'file manager': ['finder', 'file explorer', 'files'], explorer: ['file explorer'], mail: ['mail', 'outlook'], notepad: ['notepad', 'textedit', 'text editor'], cmd: ['command prompt'] };
const dist = (a, b) => { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; } return p[b.length]; };
export function pick(q, L) {
  q = String(q).toLowerCase().replace(/\.(app|exe)$/, '').replace(/^(please )?(open|launch|start|run)( the| my)? /, '').replace(/ (app|application|program)$/, '').trim(); if (!q) return;
  const N = L.map(x => [x.name.toLowerCase(), x]), eq = n => N.find(([m]) => m === n)?.[1];
  for (const n of [q, ...(ALIAS[q] || [])]) { const x = eq(n); if (x) return x; }
  const w = q.split(/\s+/), short = A => A.sort((a, b) => a[0].length - b[0].length)[0]?.[1];
  return short(N.filter(([n]) => n.startsWith(q + ' '))) || short(N.filter(([n]) => w.every(x => n.split(/\s+/).includes(x)))) || (q.length > 3 ? short(N.filter(([n]) => n.includes(q))) : undefined) || (q.length > 4 ? N.map(([n, x]) => [dist(n, q), x]).filter(([d]) => d <= 2).sort((a, b) => a[0] - b[0])[0]?.[1] : undefined);
}
const BROWSER = /^(the |my |a |default )*(web )?browser$|ব্রাউজার/i;
export const findApp = async q => BROWSER.test(String(q).trim()) ? { name: 'the browser', browser: true } : pick(q, await apps());
export async function openApp(x) {
  if (x.browser) return openIn('https://www.google.com/');
  if (MAC) return run('/usr/bin/open', ['-a', x.file]);
  if (WIN) return ps('Start-Process explorer.exe ("shell:AppsFolder\\" + $env:H_ID)', { H_ID: x.id });
  return away('gtk-launch', [path.basename(x.file)]).catch(() => away('gio', ['launch', x.file]));
}
export async function openPath(f) { if (MAC) return run('/usr/bin/open', [f]); if (WIN) return ps('Invoke-Item -LiteralPath $env:H_P', { H_P: f }); return away('xdg-open', [f]); }
const EXE = [[/chrome/i, 'chrome', ['google-chrome', 'google-chrome-stable']], [/chromium/i, 'chromium', ['chromium', 'chromium-browser']], [/brave/i, 'brave', ['brave-browser', 'brave']], [/edge/i, 'msedge', ['microsoft-edge']], [/firefox/i, 'firefox', ['firefox']], [/opera/i, 'opera', ['opera']]];
export async function openIn(url, app) {
  url = new URL(url).href; if (!/^https?:/.test(url)) throw new Error('Only web addresses can be opened.'); if (app?.browser) app = null;
  if (MAC) return run('/usr/bin/open', app ? ['-a', app.file, url] : [url]);
  const e = app && EXE.find(([r]) => r.test(app.name));
  if (WIN) return e ? ps('Start-Process -FilePath $env:H_E -ArgumentList $env:H_U', { H_E: e[1], H_U: url }) : ps('Start-Process $env:H_U', { H_U: url });
  if (e) for (const c of e[2]) try { return await away(c, [url]); } catch {}
  return away('xdg-open', [url]);
}
const SITES = { google: ['https://www.google.com/', 'search?q='], youtube: ['https://www.youtube.com/', 'results?search_query='], facebook: ['https://www.facebook.com/', 'search/top?q='], 'facebook people': ['https://www.facebook.com/', 'search/people/?q='], messenger: ['https://www.messenger.com/'], instagram: ['https://www.instagram.com/'], whatsapp: ['https://web.whatsapp.com/'], gmail: ['https://mail.google.com/'], maps: ['https://www.google.com/maps/', 'search/'], drive: ['https://drive.google.com/'], docs: ['https://docs.google.com/'], classroom: ['https://classroom.google.com/'], translate: ['https://translate.google.com/', '?text='], github: ['https://github.com/', 'search?q='], linkedin: ['https://www.linkedin.com/'], twitter: ['https://x.com/', 'search?q='], x: ['https://x.com/', 'search?q='], reddit: ['https://www.reddit.com/', 'search/?q='], wikipedia: ['https://en.wikipedia.org/', 'w/index.php?search='], chatgpt: ['https://chatgpt.com/'], claude: ['https://claude.ai/'], gemini: ['https://gemini.google.com/'], netflix: ['https://www.netflix.com/'], spotify: ['https://open.spotify.com/', 'search/'], amazon: ['https://www.amazon.com/', 's?k='], daraz: ['https://www.daraz.com.bd/', 'catalog/?q='], canva: ['https://www.canva.com/'], tiktok: ['https://www.tiktok.com/'], bing: ['https://www.bing.com/', 'search?q='] };
/** known: a famous site, opened without asking. bare: a plain domain with nothing after it. */
export function site(s, q) {
  s = String(s || 'google').trim(); q = String(q || '').trim(); const k = s.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').replace(/\.com$|\.org$/, '').replace(/^(google )(?=maps|drive|docs|classroom|translate)/, '').replace(/ ?(website|web|tab|new tab|page)$/, '').trim() || 'google';
  const S = SITES[k] || (/^(new|blank|empty)?$/.test(k) ? SITES.google : null); if (S) return { url: S[0] + (q ? S[1] ? S[1] + encodeURIComponent(q) : '' : ''), label: q && S[1] ? `${k.replace(' people', '')} results for "${q}"` : k, known: true };
  if (!/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(:\d+)?([/?#].*)?$/i.test(s)) return { url: SITES.google[0] + 'search?q=' + encodeURIComponent(q || s), label: `Google results for "${q || s}"`, known: true };
  const u = new URL(/^https?:/i.test(s) ? s : 'https://' + s); return { url: u.href, label: u.hostname, known: false, bare: u.pathname === '/' && !u.search && !u.hash ? u.hostname.replace(/^www\./, '') : '' };
}
