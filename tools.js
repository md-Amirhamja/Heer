// Everything the assistant can DO. Each tool runs on this computer.
// `confirm` returns what the owner must approve on screen before the tool runs.
import fs from 'fs';
import os from 'os';
import path from 'path';
import dns from 'dns/promises';
import net from 'net';
import { execFile, spawn } from 'child_process';
import { apps, findApp, openApp, openIn, openPath, ps, site } from './apps.js';

const HOME = fs.realpathSync(os.homedir()), MAC = process.platform === 'darwin', WIN = process.platform === 'win32';
const sh = (cmd, args, opt = {}) => new Promise((ok, no) => execFile(cmd, args, { timeout: 30000, maxBuffer: 2e7, ...opt }, (e, out, err) => e ? no(new Error((err || e.message).trim().slice(0, 500))) : ok(out)));
const clip = (s, n) => s.length > n ? s.slice(0, n) + `\n[...cut, ${s.length - n} more characters]` : s;
const lower = s => s.toLowerCase();

/** Resolve a path and refuse private places (hidden folders, Library, this app's database, anything outside home and drives). */
export function safePath(p) {
  p = String(p || '').trim().replace(/^file:\/\//, '');
  if (!p) throw new Error('No path given.');
  p = p === '~' ? HOME : /^~[\\/]/.test(p) ? path.join(HOME, p.slice(2)) : path.resolve(HOME, p);
  let base = p, rest = [];
  while (!fs.existsSync(base) && path.dirname(base) !== base) { rest.unshift(path.basename(base)); base = path.dirname(base); }
  const real = path.join(fs.realpathSync(base), ...rest);
  const under = d => lower(real) === lower(d) || lower(real).startsWith(lower(d) + path.sep);
  const drive = WIN && /^[a-z]:\\/i.test(real) && real[0].toLowerCase() !== HOME[0].toLowerCase() ? real.slice(0, 3) : null; // D:\, E:\ and so on
  const root = under(HOME) ? HOME : WIN ? drive : ['/Volumes', '/media', '/run/media', '/mnt'].find(under);
  if (!root) throw new Error('That place is off limits. I can only work in your home folder and other drives.');
  const parts = path.relative(root, real).split(path.sep);
  if (parts.some(x => x.startsWith('.')) || (root === HOME && ['library', 'appdata'].includes(lower(parts[0] || ''))) || /^(lifeos|heer)\.db/i.test(path.basename(real)) || (root !== HOME && /^(\$recycle\.bin|system volume information)$/i.test(parts[0] || '')))
    throw new Error('That is a private or system location, so I do not touch it.');
  return real;
}
const nice = p => p.startsWith(HOME) ? '~' + p.slice(HOME.length).replace(/\\/g, '/') : p;
const mustExist = p => { const r = safePath(p); if (!fs.existsSync(r)) throw new Error(`Not found: ${nice(r)}. Use find_files to look for it.`); return r; };

const RICH = /\.(docx?|rtf|rtfd|odt|webarchive|xlsx?|pptx?)$/i;
async function readAny(f) {
  if (/\.pdf$/i.test(f)) {
    const { getDocumentProxy, extractText } = await import('unpdf');
    const { text } = await extractText(await getDocumentProxy(new Uint8Array(fs.readFileSync(f))), { mergePages: true });
    if (!text.trim()) throw new Error('This PDF is scanned pictures with no text in it, so I cannot read it.');
    return text;
  }
  if (/\.docx$/i.test(f)) { const m = await import('mammoth'); return (await (m.default || m).extractRawText({ path: f })).value; }
  if (RICH.test(f)) { if (!MAC || /\.(xls|ppt)x?$/i.test(f)) throw new Error('I can read PDF, Word (.docx) and text files, but not this kind yet.'); return sh('/usr/bin/textutil', ['-convert', 'txt', '-stdout', f]); }
  const b = fs.readFileSync(f);
  if (b.subarray(0, 4000).includes(0)) throw new Error('This is not a text document, so I cannot read it.');
  return b.toString('utf8');
}
/** Markdown-like text to a real Word document. */
export async function toDocx(text) {
  const d = await import('docx'), H = [0, d.HeadingLevel.HEADING_1, d.HeadingLevel.HEADING_2, d.HeadingLevel.HEADING_3];
  const runs = s => s.split(/(\*\*.+?\*\*|\*.+?\*)/).filter(Boolean).map(x => /^\*\*.+\*\*$/.test(x) ? new d.TextRun({ text: x.slice(2, -2), bold: true }) : /^\*.+\*$/.test(x) ? new d.TextRun({ text: x.slice(1, -1), italics: true }) : new d.TextRun(x));
  const kids = text.split('\n').filter(l => l.trim()).map(l => { const h = /^(#{1,3})\s+(.*)/.exec(l), b = /^\s*[-*]\s+(.*)/.exec(l); return h ? new d.Paragraph({ heading: H[h[1].length], children: runs(h[2]) }) : b ? new d.Paragraph({ bullet: { level: 0 }, children: runs(b[1]) }) : new d.Paragraph({ children: runs(l), spacing: { after: 160 } }); });
  return d.Packer.toBuffer(new d.Document({ creator: 'Heer', styles: { default: { document: { run: { font: { ascii: 'Calibri', hAnsi: 'Calibri', cs: 'Nirmala UI' }, size: 23 } } } }, sections: [{ children: kids }] }));
}

const toTrash = async f => (await import('trash')).default(f, { glob: false });
function backup(f, dir) { fs.mkdirSync(dir, { recursive: true }); fs.copyFileSync(f, path.join(dir, Date.now() + '-' + path.basename(f))); }

const privateIp = ip => net.isIPv6(ip) ? !/^[23]/.test(ip) : /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])|22[4-9]|2[3-5]\d)\./.test(ip);
const UA = { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15', 'accept-language': 'en,bn' };
async function get(url, { signal, headers = UA } = {}) {
  for (let i = 0; i < 5; i++) {
    const u = new URL(url); if (!/^https?:$/.test(u.protocol)) throw new Error('Only web addresses can be opened.');
    let a; try { a = await dns.lookup(u.hostname.replace(/^\[|\]$/g, ''), { all: true }); } catch { throw new Error('No internet connection (or that site does not exist).'); }
    if (a.some(x => privateIp(x.address))) throw new Error('That address is on your private network, so I do not open it.');
    const r = await fetch(u, { headers, redirect: 'manual', signal: AbortSignal.any([AbortSignal.timeout(20000), ...(signal ? [signal] : [])]) });
    const to = r.status >= 300 && r.status < 400 && r.headers.get('location');
    if (to) { url = new URL(to, u).href; continue; }
    if (!r.ok) throw new Error(`The site answered with error ${r.status}.`);
    return r;
  }
  throw new Error('Too many redirects.');
}
const WIKI = { 'user-agent': 'Heer/1.0 (personal desktop assistant)', 'accept-language': 'en,bn' }; // Wikipedia refuses apps that pretend to be a browser
export const NO_SEARCH = 'The search sites are not answering right now. If this is common textbook knowledge that you are sure of, answer from your own knowledge now and say in a few words that you could not check it online. Choose the plain, well-known fact, never a surprising one. If it is something that changes (news, prices, scores, who holds a post) or you are not sure, say that you could not check it.';
const ent = s => s.replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#x?0*27;|&#39;|&apos;/gi, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => { try { return String.fromCodePoint(n); } catch { return ''; } }).replace(/&amp;/g, '&');
export const strip = h => ent(h.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript|svg|nav|footer|header|form)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
export function parseDdg(html) {
  const out = [];
  for (const m of html.matchAll(/<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>([\s\S]*?)(?=<a[^>]*class="result__a"|$)/g)) {
    let url = ent(m[1]); const d = /[?&]uddg=([^&]+)/.exec(url); if (d) url = decodeURIComponent(d[1]);
    if (!/^https?:/.test(url) || /duckduckgo\.com\/y\.js/.test(url)) continue;
    const s = /class="result__snippet"[^>]*>([\s\S]*?)<\/a>/.exec(m[3]);
    out.push({ title: strip(m[2]), url, text: s ? strip(s[1]) : '' }); if (out.length === 6) break;
  }
  return out;
}
export const urlKey = u => { try { const x = new URL(u); return x.href.replace(/\/$/, ''); } catch { return ''; } };

export function calculate(x) {
  x = String(x).replace(/[×]/g, '*').replace(/[÷]/g, '/').replace(/,(?=\d{3}\b)/g, '').replace(/\^/g, '**');
  const words = x.match(/[a-z_$][\w$]*/gi) || [], ok = ['sqrt', 'sin', 'cos', 'tan', 'log', 'log10', 'exp', 'abs', 'round', 'floor', 'ceil', 'min', 'max', 'pow', 'pi', 'e'];
  if (x.length > 300 || /[^\w\s+\-*/().,%]/.test(x) || words.some(w => !ok.includes(lower(w)) && !/^e\d*$/i.test(w))) throw new Error('Write it as plain numbers and + - * / ( ) ^ sqrt sin cos log.');
  const v = Function('"use strict";return (' + x.replace(/[a-z][a-z0-9]*/gi, (w, i) => /\d/.test(x[i - 1] || '') ? w : 'Math.' + (/^(pi|e)$/i.test(w) ? w.toUpperCase() : lower(w))) + ')')();
  if (typeof v !== 'number' || !isFinite(v)) throw new Error('That has no finite answer.');
  return `${+v.toPrecision(12)}`;
}

const S = (description, extra) => ({ type: 'string', description, ...extra });
const mine = new Set(); // Word files she made herself may be rewritten
export function makeTools({ db, today, logPrayer, NAMES, pref, backups }) {
  const like = (table, col, q) => {
    const words = lower(q).split(/\s+/).filter(w => w.length > 1).slice(0, 8);
    return db.prepare(`SELECT * FROM ${table}`).all().map(r => ({ r, n: words.filter(w => lower(r[col] || '').includes(w)).length })).filter(x => x.n).sort((a, b) => b.n - a.n || b.r.id - a.r.id).map(x => x.r);
  };
  const T = [
    // ---- daily life
    { name: 'log_prayer', desc: 'Mark a prayer as done today. Only when the user says they prayed.', p: { prayer: S('', { enum: NAMES }) }, run: a => (logPrayer(a.prayer), `Logged ${a.prayer}.`) },
    { name: 'log_habit', desc: 'Record that the user drank water or took a walk.', p: { kind: S('', { enum: ['water', 'walk'] }) }, run: a => { if (!['water', 'walk'].includes(a.kind)) throw new Error('kind must be water or walk'); db.prepare('INSERT INTO habit_logs(kind) VALUES(?)').run(a.kind); return `Logged ${a.kind}.`; } },
    { name: 'add_routine', desc: 'Add something that repeats EVERY day at a time.', p: { time: S('24-hour HH:MM'), title: S('') }, run: a => { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time)) throw new Error('time must be HH:MM, 24-hour'); db.prepare('INSERT INTO routine(time,title) VALUES(?,?)').run(a.time, a.title.slice(0, 100)); return `Added daily routine "${a.title}" at ${a.time}.`; } },
    { name: 'finish_routine', desc: 'Mark a daily routine item as done today.', p: { title: S('words from its title') }, run: a => { const r = like('routine', 'title', a.title)[0]; if (!r) throw new Error('No routine like that.'); db.prepare('UPDATE routine SET done_date=? WHERE id=?').run(today(), r.id); return `Marked "${r.title}" done.`; } },
    { name: 'add_reminder', desc: 'Set a one-time reminder.', p: { when: S('local date and time, YYYY-MM-DDTHH:MM'), text: S('what to remind') }, run: a => { const d = new Date(a.when); if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(a.when) || isNaN(d)) throw new Error('when must look like 2026-01-31T18:30'); if (d < Date.now() - 60000) throw new Error('That time has already passed. Check the current time.'); db.prepare('INSERT INTO reminders(due,text) VALUES(?,?)').run(d.toISOString(), a.text.slice(0, 300)); return `Reminder set for ${d.toLocaleString('en-GB')}: ${a.text}`; } },
    { name: 'cancel_reminder', desc: 'Cancel an upcoming reminder.', p: { text: S('words from the reminder') }, run: a => { const r = like('reminders', 'text', a.text).find(x => !x.done); if (!r) throw new Error('No reminder like that.'); db.prepare('UPDATE reminders SET done=1 WHERE id=?').run(r.id); return `Cancelled: ${r.text}`; } },
    // ---- memory
    { name: 'save_memory', desc: 'Remember a lasting fact about the user (name, goals, exams, preferences, people). Never for tasks, reminders or things to do. Never passwords or card numbers.', p: { fact: S('one short sentence') }, run: a => { if (db.prepare('SELECT 1 FROM memory WHERE lower(fact)=lower(?)').get(a.fact)) return 'Already remembered.'; db.prepare('INSERT INTO memory(fact) VALUES(?)').run(a.fact.slice(0, 300)); return `Remembered: ${a.fact}`; } },
    { name: 'forget_memory', desc: 'Delete a remembered fact when the user asks.', p: { fact: S('words from it') }, run: a => { const r = like('memory', 'fact', a.fact)[0]; if (!r) throw new Error('Nothing like that is remembered.'); db.prepare('DELETE FROM memory WHERE id=?').run(r.id); return `Forgot: ${r.fact}`; } },
    { name: 'search_past_chats', desc: 'Search older conversations with the user.', p: { words: S('a few keywords') }, run: a => like('messages', 'content', a.words).slice(0, 6).map(m => `[${m.ts} UTC] ${m.role}: ${clip(m.content, 400)}`).join('\n') || 'Nothing found.' },
    { name: 'calculate', desc: 'Exact arithmetic. Use for any maths with numbers.', p: { expression: S('e.g. (1250*3)/7') }, run: a => calculate(a.expression) },
    // ---- this computer
    { kind: 'mac', name: 'open_app', desc: 'Open an application by its everyday name, e.g. Chrome, Word, browser, calculator.', p: { name: S('') }, run: async a => { const x = await findApp(a.name); if (!x) throw new Error(`No app like "${a.name}" is installed. Similar ones: ${(await apps()).map(y => y.name).filter(n => lower(n)[0] === lower(a.name)[0]).slice(0, 6).join(', ') || 'none'}.`); await openApp(x); return `Opened ${x.name}.`; } },
    { kind: 'mac', name: 'open_website', desc: 'Open a website or a new browser tab, e.g. facebook, youtube, gmail, bbc.com. To search, give the query too.', p: { site: S('site name or address; "google" for an empty tab'), query: S('what to search for there, if anything'), browser: S('only if the user named one, e.g. Chrome') }, opt: ['query', 'browser'],
      confirm: (a, t) => { const s = site(a.site, a.query); return s.known || t.urls.has(urlKey(s.url)) || (s.bare && lower(t.said || '').includes(s.bare)) ? null : { title: 'Open this web address?', detail: s.url }; },
      run: async a => { const s = site(a.site, a.query), b = a.browser ? await findApp(a.browser) : null; if (a.browser && !b) throw new Error(`${a.browser} is not installed. Leave browser empty to use the normal one.`); await openIn(s.url, b); return `Opened ${s.label} in ${b ? b.name : 'the browser'}.`; } },
    { kind: 'mac', name: 'open_item', desc: 'Open a file or folder on screen.', p: { target: S('full path') },
      confirm: a => { const f = mustExist(a.target), s = fs.statSync(f); return /\.(app|command|sh|tool|pkg|dmg|jar|workflow|scpt|terminal|py|exe|msi|bat|cmd|ps1|vbs|vbe|js|jse|wsf|hta|reg|scr|lnk|url|desktop|appimage|deb|rpm)$/i.test(f) || (!WIN && s.isFile() && s.mode & 0o111) ? { title: 'Open this program?', detail: f } : null; },
      run: async a => { const f = mustExist(a.target); await openPath(f); return `Opened ${nice(f)}.`; } },
    { kind: 'mac', name: 'find_files', desc: 'Find files or folders by name on this computer.', p: { name: S('part of the name') }, run: async (a, t) => {
      let hits = [];
      const words = a.name.split(/[\s_\-.]+/).filter(Boolean), all = f => words.every(w => lower(path.basename(f)).includes(lower(w)));
      if (MAC && words.length) hits = (await sh('/usr/bin/mdfind', ['-name', words.reduce((x, y) => y.length > x.length ? y : x)], { signal: t.signal })).split('\n').filter(f => f && all(f));
      if (!hits.length) { const walk = (d, n) => { let L; try { L = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of L) { if (hits.length > 60) return; if (/^(\.|\$|node_modules$|Library$|AppData$|System Volume)/.test(e.name)) continue; const f = path.join(d, e.name); if (words.length && all(f)) hits.push(f); if (e.isDirectory() && n) walk(f, n - 1); } }; walk(HOME, 5); if (WIN) for (const l of 'DEFGH') if (fs.existsSync(l + ':\\')) walk(l + ':\\', 4); }
      const ok = []; for (const h of hits) { try { const r = safePath(h); if (/[\\/]node_modules[\\/]/.test(r)) continue; const s = fs.statSync(r); ok.push([s.mtimeMs, `${r}${s.isDirectory() ? '/' : ''}  (changed ${s.mtime.toLocaleDateString('en-GB')})`]); } catch {} if (ok.length > 200) break; }
      return ok.length ? ok.sort((x, y) => y[0] - x[0]).slice(0, 20).map(x => x[1]).join('\n') + '\n(These are only names. To know what a file says, call read_file with its full path above.)' : 'No files with that name. Try one distinctive word from the name.'; } },
    { kind: 'mac', name: 'list_folder', desc: 'List what is in a folder.', p: { path: S('e.g. ~/Desktop') }, run: a => { const d = mustExist(a.path); const L = fs.readdirSync(d, { withFileTypes: true }).filter(e => !e.name.startsWith('.')); return nice(d) + ':\n' + (clip(L.slice(0, 120).map(e => e.name + (e.isDirectory() ? '/' : '')).join('\n'), 5000) || '(empty)') + (L.length > 120 ? `\n[${L.length - 120} more]` : ''); } },
    { kind: 'mac', name: 'read_file', desc: 'Read a document: text, code, PDF or Word.', p: { path: S(''), part: { type: 'integer', description: '1 for the start, 2 for the next part' } }, opt: ['part'], run: async a => { const f = mustExist(a.path); if (fs.statSync(f).isDirectory()) throw new Error('That is a folder. Use list_folder.'); if (fs.statSync(f).size > 3e7) throw new Error('That file is too big.'); const t = await readAny(f), N = 9000, k = Math.max(1, Math.round(a.part || 1)), n = Math.max(1, Math.ceil(t.length / N)); return `${nice(f)} (part ${k} of ${n}):\n${t.slice((k - 1) * N, k * N) || '(nothing here)'}`; } },
    { kind: 'mac', name: 'write_file', desc: 'Create a document (.txt .md .docx .html, code) or replace a text file. Write the COMPLETE content.', p: { path: S('e.g. ~/Desktop/essay.docx'), content: S('full content; markdown headings are fine for .docx') },
      confirm: a => { const f = safePath(a.path), old = fs.existsSync(f); if (old && fs.statSync(f).isDirectory()) throw new Error('That is a folder. Add a file name.'); if (old && !mine.has(f) && (RICH.test(f) || /\.pdf$/i.test(f))) throw new Error('I do not overwrite Word or PDF files, because that would destroy their formatting. Save under a new name.'); if (/\.pdf$/i.test(f)) throw new Error('I cannot make PDF files. Use .docx.'); if (/\.(doc|rtf|odt|xlsx?|pptx?)$/i.test(f)) throw new Error('Use .docx, .md or .txt.'); return { title: old ? 'Replace this file? (a backup is kept)' : 'Create this file?', detail: f + '\n\n' + a.content }; },
      run: async a => { const f = safePath(a.path); fs.mkdirSync(path.dirname(f), { recursive: true });
        if (/\.docx$/i.test(f)) { if (fs.existsSync(f)) backup(f, backups); fs.writeFileSync(f, await toDocx(a.content)); mine.add(f); }
        else { if (fs.existsSync(f)) backup(f, backups); fs.writeFileSync(f, a.content); }
        return `Saved ${nice(f)}.`; } },
    { kind: 'mac', name: 'edit_file', desc: 'Change one passage in a text or code file. Read the file first.', p: { path: S(''), find: S('exact text now in the file'), replace: S('new text') },
      confirm: async a => { const f = mustExist(a.path); if (RICH.test(f) || /\.pdf$/i.test(f)) throw new Error('Word and PDF files cannot be edited in place. Read it, then write_file a new .docx.'); const n = (await readAny(f)).split(a.find).length - 1; if (!a.find || n !== 1) throw new Error(n ? `That text appears ${n} times. Use a longer passage.` : 'That exact text is not in the file. Read the file again.'); return { title: 'Make this change? (a backup is kept)', detail: `${f}\n\nREMOVE:\n${a.find}\n\nPUT:\n${a.replace}` }; },
      run: a => { const f = mustExist(a.path), s = fs.readFileSync(f, 'utf8'); if (s.split(a.find).length !== 2) throw new Error('The file changed. Read it again.'); backup(f, backups); fs.writeFileSync(f, s.replace(a.find, () => a.replace)); return `Changed ${nice(f)}.`; } },
    { kind: 'mac', name: 'move_file', desc: 'Move or rename a file or folder.', p: { from: S(''), to: S('full new path') }, confirm: a => { const f = mustExist(a.from), t = safePath(a.to); if (fs.existsSync(t)) throw new Error('Something is already there. Give the full new path including the file name.'); return { title: 'Move this?', detail: `${f}\n→ ${t}` }; }, run: async a => { const f = mustExist(a.from), t = safePath(a.to); if (fs.existsSync(t)) throw new Error('Something is already there.'); fs.mkdirSync(path.dirname(t), { recursive: true }); try { fs.renameSync(f, t); } catch (e) { if (e.code !== 'EXDEV') throw e; fs.cpSync(f, t, { recursive: true, errorOnExist: true, force: false }); await toTrash(f); } return `Moved to ${nice(t)}.`; } },
    { kind: 'mac', name: 'trash_file', desc: 'Put a file or folder in the Trash.', p: { path: S('') }, confirm: a => { const f = mustExist(a.path); if (f === HOME || path.dirname(f) === '/Volumes' || path.dirname(f) === f) throw new Error('No, that is far too much to delete.'); return { title: 'Move this to the Trash?', detail: f }; },
      run: async a => { const f = mustExist(a.path); await toTrash(f); return `Moved ${nice(f)} to the ${WIN ? 'Recycle Bin' : 'Trash'}.`; } },
    { kind: 'mac', name: 'run_command', desc: 'Run a terminal command, only when no other tool fits. ' + (MAC ? 'This is a Mac: zsh, and osascript can control apps, volume and settings.' : WIN ? 'This is Windows: write PowerShell.' : 'This is Linux: bash.') + '', p: { command: S(''), why: S('plain-words reason') }, confirm: a => ({ title: 'Run this command on your computer?', detail: a.command + '\n\nReason given: ' + a.why, danger: true }),
      run: (a, t) => new Promise(ok => { const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/KEY|TOKEN|SECRET|PASS/i.test(k) && k !== 'ELECTRON_RUN_AS_NODE')); const c = spawn(...(WIN ? ['powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', a.command]] : [MAC ? '/bin/zsh' : '/bin/bash', ['-lc', a.command]]), { windowsHide: true, cwd: HOME, env, signal: t.signal, timeout: 120000 }); let o = ''; const add = d => { if (o.length < 2e5) o += d; }; c.stdout.on('data', add); c.stderr.on('data', add); c.on('error', e => ok('Failed: ' + e.message)); c.on('close', (code, sig) => ok(`${sig ? 'Stopped (took too long or was cancelled)' : 'Exit code ' + code}\n${clip(o, 6000)}`)); }) },
    { kind: 'mac', name: 'computer_status', desc: 'Battery, disk space, memory of this computer.', p: {}, run: async () => { const g = n => (n / 1e9).toFixed(1) + ' GB', d = fs.statfsSync(HOME); let bat = ''; if (MAC) try { bat = '\nPower: ' + (await sh('/usr/bin/pmset', ['-g', 'batt'])).replace(/\s+/g, ' ').slice(0, 200); } catch {} if (WIN) try { const p = (await ps('(Get-CimInstance Win32_Battery).EstimatedChargeRemaining')).trim(); if (p) bat = `\nBattery: ${p}%`; } catch {} if (!MAC && !WIN) try { bat = `\nBattery: ${fs.readFileSync('/sys/class/power_supply/BAT0/capacity', 'utf8').trim()}%`; } catch {} return `${os.hostname()}\nMemory: ${g(os.totalmem())}\nMain disk: ${g(d.bavail * d.bsize)} free of ${g(d.blocks * d.bsize)}\nOn for ${(os.uptime() / 3600).toFixed(1)} hours${bat}`; } },
    // ---- internet
    { kind: 'web', name: 'web_search', desc: 'Search the internet for facts, news, prices, people, places, numbers or anything you are not completely sure of.', p: { query: S('') }, run: async (a, t) => {
      if (/\bweather\b|\bforecast\b|আবহাওয়া|আবহাওয়া/i.test(a.query) && !/news|history|climate/i.test(a.query)) throw new Error('Search snippets are often wrong about weather. Call the weather tool instead.');
      let r = []; try { r = parseDdg(await (await get('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(a.query), t)).text()); } catch (e) { if (t.signal?.aborted) throw e; }
      if (!r.length) try { const l = /[\u0980-\u09FF]/.test(a.query) ? 'bn' : 'en', j = await (await get(`https://${l}.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=5&srsearch=` + encodeURIComponent(a.query), { ...t, headers: WIKI })).json(); r = (j.query?.search || []).map(x => ({ title: x.title + ' (Wikipedia)', url: `https://${l}.wikipedia.org/wiki/` + encodeURIComponent(x.title.replace(/ /g, '_')), text: strip(x.snippet) })); } catch (e) { if (t.signal?.aborted) throw e; return NO_SEARCH; }
      for (const x of r) t.urls.add(urlKey(x.url));
      return r.map((x, i) => `${i + 1}. ${x.title}\n${x.url}\n${x.text}`).join('\n\n') || 'No results.'; } },
    { kind: 'web', name: 'read_webpage', desc: 'Read a page from the search results or one the user gave.', p: { url: S('') }, confirm: (a, t) => t.urls.has(urlKey(a.url)) ? null : { title: 'Let me read this web address?', detail: a.url },
      run: async (a, t) => { const r = await get(a.url, t); if (!/text|json|xml/.test(r.headers.get('content-type') || 'text')) throw new Error('That is not a readable page.'); const h = (await r.text()).slice(0, 3e6); return clip(strip(h), 9000) || 'The page has no readable text.'; } },
    { kind: 'web', name: 'weather', desc: 'Weather now and for the next days. Always use this for weather, not web_search.', p: { place: S('city; leave empty for home') }, opt: ['place'], run: async (a, t) => {
      let lat = pref('lat', process.env.LAT || 23.8103), lon = pref('lng', process.env.LNG || 90.4125), name = 'home';
      if (a.place && !/\b(home|here|my|current|local|user|your|tomorrow|today|location)\b|^\W*$/i.test(a.place)) { const g = (await (await get('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(a.place), t)).json()).results?.[0]; if (!g) throw new Error('I do not know that place. Give only the city name, or leave place empty for home.'); lat = g.latitude; lon = g.longitude; name = `${g.name}, ${g.country}`; }
      const j = await (await get(`https://api.open-meteo.com/v1/forecast?latitude=${+lat}&longitude=${+lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=4&timezone=auto`, t)).json();
      const c = j.current, d = j.daily; return `Weather for ${name}: now ${c.temperature_2m}°C (feels ${c.apparent_temperature}°C), humidity ${c.relative_humidity_2m}%, rain ${c.precipitation} mm, wind ${c.wind_speed_10m} km/h.\n` + d.time.map((x, i) => `${x}: ${d.temperature_2m_min[i]} to ${d.temperature_2m_max[i]}°C, rain chance ${d.precipitation_probability_max[i]}%`).join('\n'); } },
  ];
  const map = new Map(T.map(t => [t.name, t]));
  const schema = t => ({ type: 'function', function: { name: t.name, description: t.desc, parameters: { type: 'object', properties: t.p, required: Object.keys(t.p).filter(k => !t.opt?.includes(k)) } } });
  return {
    names: new Set(map.keys()),
    list: ({ mac, web }) => T.filter(t => !t.kind || (t.kind === 'mac' ? mac : web)).map(schema),
    /** Runs one tool. `approve` shows the request to the owner and resolves true or false. */
    async run(name, args, turn, approve) {
      const t = map.get(name);
      if (!t || (t.kind === 'mac' && !turn.mac) || (t.kind === 'web' && !turn.web)) return { ok: false, text: `Error: no tool called ${name} is available now.` };
      try {
        if (!args || typeof args !== 'object') throw new Error('The arguments were not valid JSON.');
        for (const k in t.p) {
          if (args[k] == null) { if (t.opt?.includes(k)) continue; throw new Error(`Missing "${k}".`); }
          if (t.p[k].type === 'string') { if (typeof args[k] === 'object') throw new Error(`"${k}" must be text.`); args[k] = String(args[k]); }
        }
        const need = await t.confirm?.(args, turn);
        if (need && !(await approve(need))) return { ok: false, denied: true, text: 'The user said NO to this. Do not try it again or work around it. Ask what they would like instead.' };
        return { ok: true, text: String(await t.run(args, turn)) };
      } catch (e) { return { ok: false, text: 'Error: ' + e.message }; }
    },
  };
}
