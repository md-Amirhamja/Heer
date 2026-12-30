// Messages to people on Facebook. She never guesses who somebody is: the first time the user clicks the right person,
// after that she remembers that chat (only on this computer) and does it alone.
import { execFile } from 'child_process';
import * as hands from './hands.js';
import { findApp, openIn, site } from './apps.js';
const MAC = process.platform === 'darwin';
const osa = (...lines) => new Promise((ok, no) => execFile('/usr/bin/osascript', lines.flatMap(l => ['-e', l]), { timeout: 45000 }, (e, out, err) => e ? no(e.killed ? new Error('waiting for permission') : new Error((err || e.message).trim().slice(0, 300))) : ok(out.trim())));
const pause = ms => new Promise(r => setTimeout(r, ms)), squash = s => String(s || '').replace(/\s+/g, ' ').trim(), low = s => squash(s).toLowerCase().normalize('NFC');
let wait = null, last = null; // the message that waits for the user to show the right person; what to say about it
const fresh = () => wait && Date.now() - wait.at < 6e5 ? wait : (wait = null);
export const waiting = () => fresh() && { name: wait.name, text: wait.text };
export const forget = () => { wait = last = null; };

/* ---------- understanding the request ---------- */
const VERB = '(?:send|sent|sand|write|give|drop|text|message|msg|massage|inbox)', NOUN = '(?:message|msg|massage|text|sms|inbox)', B = /\b(google chrome beta|chrome beta|google chrome|chrome|brave|safari|firefox|edge)\b/;
const BMSG = '(?:মেসেজ|ম্যাসেজ|মেসেস|মেসেঞ্জ|এসএমএস|এস এম এস|message|sms)[^ ]*', BDO = '(?:দা|দে|দি|পাঠা|কর|সেন্ড|সেন্ট|লেখ|লিখ)[^ ]*';
const NOTNAME = /^(?:of|about|from|in|on|at|for|this|these|those|is|are|what|and|or) |^(?:my|the|a|an|me|him|her|them|it|this|that|someone|আমাকে|আমার|তাকে|ওকে|আমা|তোমা|তা|ও|সবাই|কাউ|কা)$|(?:^| )(?:file|email|mail|whatsapp|telegram|ফাইল|ইমেইল)(?: |$)/;
/** low text (spelling already fixed by quick.js) + the words as they were typed -> { name, text, browser } | { ready } | { cancel } | null */
export function parse(t, raw = t) {
  const keep = s => { s = squash(s).replace(/^[ ,:"“]+|[ ,"”]+$/g, ''); const i = low(raw).indexOf(s); return i < 0 ? s : squash(raw).normalize('NFC').substr(i, s.length); }; let m;
  t = low(t).replace(/[।.!?]+$/, ''); const words = s => { s = squash(s); if (!s) return ''; const r = squash(raw).normalize('NFC').replace(/[।.]+$/, ''); return low(r).includes(low(s)) ? keep(s) : squash(r.split(' ').slice(-s.split(' ').length).join(' ')).replace(/^[ ,:"“]+|["”]+$/g, ''); };
  if (fresh()) {
    const a = t.replace(/^(?:(?:ok|okay|yes|yeah|now|please|heer|done|and|হ্যাঁ|হা|ওকে|এখন|এবার|আচ্ছা|হয়েছে|হয়েছে)[ ,.]+)+/, '');
    if (/^(?:cancel|(?:do not|don t|dont|don't) send|leave it|forget it|never mind|no don.?t|বাদ|বাতিল|পাঠিও না|পাঠাবে না|লাগবে না)/.test(a)) return { cancel: true };
    if ((m = /^(?:no[ ,]+(?:say|write|send|type)|(?:the )?message is|না[ ,]+(?:লেখো|লিখো|বলো|লেখ))[ :,]+(.+)$/.exec(a)) || (!wait.text && (m = /^(?:say|write|send|type|লেখো|লিখো|বলো|লেখ)?[ :,]*(.+)$/.exec(a)) && !/^(?:open|search|play|what|who|how|why)\b/.test(a) && a.split(' ').length < 30 && !/^(?:send|sent)(?: it)?$/.test(a))) return { name: wait.name, text: keep(m[1]), again: true };
    if (wait.text && !wait.other && (/^(?:(?:do|send|sent) (?:it|that|this)|do|go|go ahead|go on|yes|yeah|yep|ok|okay|sure|right|done|i did(?: it)?|that s (?:him|her)|that is (?:him|her)|(?:হ্যাঁ|হা|জি|ওকে|ঠিক আছে)|(?:করো|কর|করে দাও|দাও|দিয়ে দাও|দিয়ে দাও))(?: (?:now|please|it|then|এখন))*$/.test(a) || /^(?:yes|yeah|ok|okay|হ্যাঁ|ওকে|done)$/.test(t))) return { ready: true };
    if (/^(?:send|sent|sand)(?: (?:it|the|message|sms|him|her|them|now|please|to))*$|^(?:the )?chat is open$|^i (?:have )?(?:opened|clicked|open|click)(?: (?:it|the|his|her|on|chat|name|profile|him))*$|^(?:মেসেজ(?:টা)? ?)?(?:সেন্ড|সেন্ট|পাঠাও|পাঠিয়ে|পাঠিয়ে|পাঠায়|পাঠা)[^ ]*(?: ?(?:কর|দা|দে)[^ ]*)?$|^(?:চ্যাট ?|নামে ?|প্রোফাইল ?)?(?:খুলেছি|খুলছি|ক্লিক করেছি|ওপেন করেছি)$/.test(a)) return { ready: true };
  }
  if (wait) wait.other = true; // they talked about something else since, so a plain "yes" no longer means this message
  if (t.length > 400 || /^(?:how|what|why|when|who|should|can i|do not|don.?t|did|if)\b/.test(t)) return null;
  const br = (B.exec(t) || [])[1] || '', done = (name, text) => { name = squash(name).replace(/^(?:for|like|about|named?|facebook(?:ে|এ|তে)?|গিয়ে|গিয়ে) /, '').replace(/ (?:(?:on|in) (?:my )?(?:facebook|messenger)|profile|প্রোফাইল)$/, ''); return !name || name.split(' ').length > 5 || NOTNAME.test(name) || / (?:and|এবং) /.test(name) ? null : { name: keep(name), text: words(text || ''), browser: br }; };
  // "... search Rahim Khan and message him hello"
  if (m = new RegExp(`^(.+?)[ ,.]+(?:(?:and|then|also)[ ,]+)*${VERB}(?: to)? (?:him|her|them)\\b(?: (?:a|an|the|to))*(?: ${NOUN})?(?: (?:that|saying|like|to say))?[ :,]*(.*)$`).exec(t) || new RegExp(`^(.+?)[ ,.]+(?:(?:and|then|also)[ ,]+)+(?:send|sent|sand|write|give|drop) (?:(?:a|an|the) )?${NOUN}(?: to (?:him|her|them))?(?: (?:that|saying))?[ :,]*(.*)$`).exec(t)) {
    const s = /.*(?:search|find|look up)(?: (?:on|in) (?:my )?facebook)?(?: (?:for|like))? (.+)$/.exec(m[1]) || /.*\bopen (.+?)(?: profile)$/.exec(m[1]); if (s) return done(s[1].replace(/ and$/, ''), m[2]);
  }
  if (m = new RegExp(`(?:^|[ ,])(?:send|sent|write|give|drop) (?:(?:a|an|the) )?${NOUN} to (.+?)(?: (?:on|in) (?:facebook|messenger))?(?: (?:that|saying)|:|,) ?(.+)$`).exec(t) || new RegExp(`(?:^|(?:and|then|please|to)[ ,]+)(?:message|msg|text) (.+?)(?: (?:on|in) (?:facebook|messenger))?(?: saying|:) ?(.+)$`).exec(t)) return done(m[1], m[2]);
  if ((m = /(?:^|[ ,])(?:send|sent|text|message) (.+) to (.+?) (?:on|in) (?:my )?(?:facebook|messenger)$/.exec(t))) return done(m[2], m[1].replace(new RegExp(`^(?:a )?${NOUN} `), ''));
  if (m = new RegExp(`^(.+?)[ ,]+(?:(?:এবং|আর|তারপর|and)[ ,]+)?(?:তাকে|ওকে|তারে|উনাকে|ওনাকে) (?:(.+?) )?(?:একটা |একটি )?${BMSG}(?: ?${BDO})*(?: যে)?[ :,]*(.*)$`).exec(t)) { const s = /^(?:.*facebook(?:ে|এ|তে)? )?(.+?)(?:কে|টা)? ?(?:সার্চ|খোঁজ|খুঁজ|search)/.exec(m[1]); if (s) return done(s[1], m[3] || m[2]); }
  if ((m = new RegExp(`^(?:.*?(?:facebook|messenger)(?:ে|এ|তে)?(?: (?:গিয়ে|গিয়ে|ঢুকে|open|ওপেন)(?: ?কর[^ ]*)?)* )?(.+?)(?:কে|রে) (?:(.+?) )?(?:একটা |একটি )?${BMSG}(?: ?${BDO})+(?: যে)?[ :,]*(.*)$`).exec(t)) && !/ (?:সার্চ|ওপেন)/.test(m[1])) return done(m[1], m[3] || m[2]);
  return null;
}

/* ---------- pages ---------- */
const THREAD = /^https:\/\/(?:(?:www|web)\.)?(?:facebook\.com\/messages\/(?:e2ee\/)?t\/[\w.]+|messenger\.com\/(?:e2ee\/)?t\/[\w.]+)/, RESERVED = /^(?:search|messages|friends|watch|marketplace|groups|gaming|home|home\.php|me|notifications|settings|pages|events|reel|reels|stories|login|login\.php|bookmarks|saved|ads|help|photo|photo\.php|story\.php|permalink\.php|checkpoint|privacy|policies|memories|share|hashtag|public|profile\.php|people)$/i;
/** The chat that belongs to a page the user has in front: an open chat or somebody's profile. */
export function chatOf(u) {
  try { const x = new URL(u), t = THREAD.exec(x.href); if (t) return t[0]; if (x.protocol !== 'https:' || !/^(?:(?:www|web|m)\.)?facebook\.com$/.test(x.hostname)) return ''; const id = /^\/profile\.php$/.test(x.pathname) ? (/^\d+$/.exec(x.searchParams.get('id') || '') || [])[0] : (/^\/people\/[^/]+\/(\d+)/.exec(x.pathname) || [])[1] || (/^\/([A-Za-z0-9.]{3,60})\/?$/.exec(x.pathname) || [])[1]; return id && !RESERVED.test(id) ? 'https://www.facebook.com/messages/t/' + id : ''; } catch { return ''; }
}
const quote = s => '"' + String(s).replace(/[\\"]/g, '\\$&') + '"', READS = /chrome|chromium|brave|edge|opera|vivaldi|safari/i;
const page = async b => { if (!MAC || !b || !READS.test(b.name)) return null; const saf = /safari/i.test(b.name), t = saf ? 'front document' : 'active tab of front window'; try { const [url, title] = (await osa(`tell application ${quote(b.name)}`, `set u to URL of ${t}`, `set n to ${saf ? 'name' : 'title'} of ${t}`, `set l to ${saf ? 'false' : `loading of ${t}`}`, 'end tell', 'return u & linefeed & l & linefeed & n').then(o => { const [u, l, ...n] = o.split('\n'); return [u, [l === 'true', n.join(' ')]]; })); return { url, busy: title[0], title: title[1] }; } catch (e) { if (/waiting for permission/.test(e.message)) throw new Error(`Your Mac is asking: "Heer wants to control ${b.name}". Press Allow (or OK) in that window, then say send again.`); if (/-1743|not authori[sz]ed/i.test(e.message)) throw new Error(`This Mac has not allowed Heer to look at ${b.name} yet. Open System Settings > Privacy & Security > Automation, switch on ${b.name} under Heer, then say send again.`); return null; } };
const frontBrowser = async () => { if (!MAC) return null; try { const n = await osa('tell application "System Events" to get name of first process whose frontmost is true'); return READS.test(n) ? await findApp(n) : null; } catch { return null; } };
const nameOf = t => squash(String(t || '').replace(/^\(\d+\+?\)\s*/, '').replace(/\s*[|•-]\s*(?:Facebook|Messenger).*$/i, '')).replace(/^(?:Facebook|Messenger|Chats?)$/i, '');

/* ---------- people she has been shown ---------- */
const far = (a, b) => { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; } return p[b.length]; };
export function make(db, io = {}) {
  const D = { page, front: frontBrowser, open: openIn, type: hands.type, pause, app: findApp, mac: MAC, ...io };
  db.exec('CREATE TABLE IF NOT EXISTS people(said TEXT PRIMARY KEY, name TEXT, url TEXT, ts TEXT DEFAULT CURRENT_TIMESTAMP)');
  const find = said => { const q = low(said); if (!q) return null; const all = db.prepare('SELECT * FROM people ORDER BY ts DESC').all(), x = all.find(p => p.said === q || low(p.name) === q); if (x) return { ...x, sure: true }; const near = all.map(p => [Math.min(far(q, p.said) / Math.max(q.length, p.said.length), far(q, low(p.name)) / Math.max(q.length, p.name.length)), p]).filter(([d]) => d <= .3).sort((a, b) => a[0] - b[0]); const first = q.includes(' ') ? [] : all.filter(p => low(p.name).split(' ')[0] === q), urls = new Set(first.map(p => p.url)); const y = near[0]?.[1] || (urls.size === 1 ? first[0] : null); return y ? { ...y, sure: false } : null; };
  const learn = (said, name, url) => { for (const s of new Set([low(said), low(name)])) if (s) db.prepare('INSERT INTO people(said,name,url) VALUES(?,?,?) ON CONFLICT(said) DO UPDATE SET name=excluded.name,url=excluded.url,ts=CURRENT_TIMESTAMP').run(s, name || said, url); };
  const settle = async b => { let p = null; for (let i = 0; i < 30; i++) { await D.pause(400); p = await D.page(b); if (!p || (!p.busy && i > 2)) break; } await D.pause(p ? 1500 : 4000); return p; };
  const say = o => { last = o; return o.en; };
  async function deliver(b, url, name) { // the right chat is known
    await D.open(url, b); if (!b && D.mac) { await D.pause(1200); b = await D.front(); } const p = await settle(b); if (D.mac && !p) throw new Error('I opened the chat, but I could not check it, so I did not send anything. Say send to try again.'); if (p && !THREAD.test(p.url)) throw new Error('Facebook did not open the chat. Please sign in to Facebook in that browser, then say send again.');
    await D.type(b?.name, wait.text, true); const t = wait.text; wait = null; return say({ en: `Sent "${t}" to ${name}. Take a quick look that it went through.`, bn: `${name}-কে "${t}" পাঠিয়ে দিলাম। একবার দেখে নিও গেছে কি না।` });
  }
  return {
    find,
    confirm(a, theirs) { if (a.ready || a.cancel) return null; const p = D.mac && a.text && find(a.name); return p && !(p.sure && theirs) ? { title: `Send this to ${p.name} on Facebook?`, detail: a.text } : null; },
    async run(a) {
      if (a.cancel) { wait = null; return say({ en: "Okay, I won't send it.", bn: 'ঠিক আছে, পাঠাচ্ছি না।' }); }
      if (!a.ready) {
        const name = squash(a.name).slice(0, 80), text = String(a.text || '').trim().slice(0, 2000), same = fresh() && low(wait.name) === low(name) && a.again, b = same ? wait.browser : a.browser ? await D.app(a.browser) : null; if (a.browser && !b) throw new Error(`${a.browser} is not installed.`);
        if (!name) throw new Error('Say who the message is for.');
        const known = D.mac && text ? find(name) : null, app = b?.browser ? null : b; wait = { name, text, browser: app, at: Date.now() };
        if (known) { return deliver(app, known.url, known.name); }
        if (!same) { await D.open(site('facebook people', name).url, app); if (!app && D.mac) { await D.pause(1200); wait.browser = await D.front(); } }
        const t = text ? `"${text}"` : '';
        return say(text ? { en: D.mac ? `I searched for ${name}. Click the right person's name, then say "send" and I will send ${t}. Next time I will do it alone.` : `I searched for ${name}. Open the chat with them, click in the message box, then say "send" and I will send ${t}.`, bn: D.mac ? `${name} সার্চ করে দিলাম। সঠিক মানুষটার নামে ক্লিক করো, তারপর বলো "সেন্ড", আমি ${t} পাঠিয়ে দেব। পরের বার নিজেই পারব।` : `${name} সার্চ করে দিলাম। তার চ্যাটটা খুলে লেখার ঘরে ক্লিক করো, তারপর বলো "সেন্ড", আমি ${t} পাঠিয়ে দেব।` } : { en: `I searched for ${name}. What should I write to them?`, bn: `${name} সার্চ করে দিলাম। কী লিখব?` });
      }
      if (!fresh()) throw new Error('No message is waiting. Say who to message and what to write.'); if (!wait.text) return say({ en: `What should I write to ${wait.name}?`, bn: `${wait.name}-কে কী লিখব?` });
      const b = wait.browser, p = await D.page(b), url = p && chatOf(p.url);
      if (D.mac && !p) throw new Error(b ? `I could not look at the page in ${b.name}. Keep the person's page open there and say send again.` : 'I can do this in Chrome, Safari, Brave or Edge. Ask me again and name one of them.'); // never type without knowing where
      if (p && !url) throw new Error("I cannot see which person you mean yet. Click the right person's name so that their page opens, then say send.");
      if (url) { const said = wait.name, name = nameOf(p.title) || said; if (!THREAD.test(p.url)) { const r = await deliver(b, url, name); learn(said, name, url); return r; } await D.type(b.name, wait.text, true); const t = wait.text; wait = null; learn(said, name, url); return say({ en: `Sent "${t}" to ${name}. Take a quick look that it went through.`, bn: `${name}-কে "${t}" পাঠিয়ে দিলাম। একবার দেখে নিও গেছে কি না।` }); }
      await D.type(b?.name, wait.text, true); const t = wait.text; wait = null; return say({ en: `Typed "${t}" and pressed Enter.`, bn: `"${t}" লিখে এন্টার দিলাম।` });
    },
  };
}
export const reply = bn => last ? last[bn ? 'bn' : 'en'] : bn ? 'হয়ে গেছে।' : 'Done.';
