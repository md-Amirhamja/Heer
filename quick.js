// Simple commands ("open Chrome", "ইউটিউবে গান সার্চ করো") run at once, without waiting for the brain.
// Anything not fully understood here goes to the brain as usual.
import * as message from './message.js';
import { findApp, site } from './apps.js';
import { state } from './media.js';
import { known } from './draw.js';
import { remind, said } from './remind.js';
export const BETA = /(?:গুগল |google )?(?:ক্র(?:োম|ম|ো)?|chrome) ?(?:বেটা|বিটা)(?:টা|টি)?(?:তে|য়)?/gi; // "ক্র বেটাতে" is how speech recognition writes Chrome Beta
const BN = [[/\b(?:crome|chorme|crom|krome|crhome|chrom|corome)\b/g, 'chrome'], [/ইন ?ক(?:্র)?ো?ম ?(?:বেটা|বিটা)/g, 'in chrome beta'], [BETA, 'chrome beta'], [/\bchrome (?:data|better|bitter|bit a|beater|bata|vita|peta|beat her)\b/g, 'chrome beta'], [/\b(?:opin|opem|oben|open up|go to)\b/g, 'open'], [/\bface ?book\b/g, 'facebook'], [/\byou tube\b/g, 'youtube'], [/গুগল ক্র?[ো]?ম|গুগোল ক্রোম|ক্রোম|ক্রম/g, 'chrome'], [/ব্রেভ/g, 'brave'], [/ফায়ার ?ফক্স|ফায়ার ?ফক্স/g, 'firefox'], [/সাফারি/g, 'safari'], [/ব্রাউজার/g, 'browser'], [/ই?উ?টিউব|ইউ টিউব/g, 'youtube'], [/ফে(?:ই|য়|য়)?স ?বু?ক/g, 'facebook'], [/মেসেঞ্জার/g, 'messenger'], [/হোয়াটস ?অ্যাপ|হোয়াটস ?অ্যাপ|হোয়াটসঅ্যাপ/g, 'whatsapp'], [/ইনস্টাগ্রাম/g, 'instagram'], [/জি ?মেইল|জিমেল/g, 'gmail'], [/গুগল|গুগোল/g, 'google'], [/ক্যালকুলেটর/g, 'calculator'], [/ক্যালেন্ডার/g, 'calendar'], [/নোটপ্যাড/g, 'notepad'], [/নোটস?/g, 'notes'], [/সেটিংস?/g, 'settings'], [/ফটোশপ/g, 'photoshop'], [/ওয়ার্ড|ওয়ার্ড/g, 'word'], [/এক্সেল/g, 'excel'], [/পাওয়ার ?পয়েন্ট|পাওয়ার ?পয়েন্ট/g, 'powerpoint'], [/স্পটিফাই/g, 'spotify'], [/টেলিগ্রাম/g, 'telegram'], [/চ্যাট ?জিপিটি/g, 'chatgpt'], [/উইকিপিডিয়া|উইকিপিডিয়া/g, 'wikipedia'], [/ম্যাপস?/g, 'maps']];
const TAB = /^(?:(?:a|an|one|another|new|blank|empty|একটা|একটি|একতি|এক|নতুন|আরেকটা|new) )*(?:tab|ট্যাব|ট্যাপ|টাব|টাপ)$/;
const FILL = /^(?:(?:hey|ok|okay|so|now|right now|please|just|then|and|also|can you|could you|will you|i say(?: to)?|i said|i want you to|you|heer|boss|i am your boss|i m your boss|not your friend|i mean|i told you|to you|that|to|yes|yeah|no|listen|again|ওকে|আইসে|আই সে|তাইলে|শোনো|তুমি কি|তোমাকে|হ্যাঁ|আচ্ছা|ঠিক আছে|এখন|তো|প্লিজ|একটু|হীর|তুমি|আমার|আমার জন্য|তাহলে|হচ্ছে|এবার)[ ,]+)+/i;
const clean = s => s.replace(/[।.!?,]+$/g, '').replace(/\s+/g, ' ').trim();
/* ---- music and the computer's own controls ---- */
const MW = /(?:^| )(?:songs?|music|সং|মিউজিক|গান\S*|গজল\S*|নাত|সঙ্গীত|playlist|প্লেলিস্ট)(?= |$)/, WHERE = /\s*(?:(?:on|in|from|using|with) )?(?:the )?(google chrome beta|chrome beta|google chrome|chrome|brave|safari|firefox|edge)(?:ে|এ|তে)?(?=[ ,;.]|$)/;
const EMPTY = /^(?:a|an|the|some|any|random|song|songs|music|good|nice|for|me|something|and|please|now|just|one|like|of|to|relaxing song|একটা|একটি|একটু|কোনো|যেকোনো|র‍্যান্ডম|গান|গানটা|মিউজিক|সং|ভালো|সুন্দর|আমাকে|আমার|জন্য|কিছু|তো|এখন)$/;
const NTH = { first: 1, '1st': 1, second: 2, '2nd': 2, third: 3, '3rd': 3, fourth: 4, '4th': 4, fifth: 5, প্রথম: 1, দ্বিতীয়: 2, দ্বিতীয়: 2, তৃতীয়: 3, তৃতীয়: 3 };
function play(rest) {
  let browser = '', q = ' ' + rest.replace(/^(?:and |আমি )?(?:i (?:want|wanna)(?: to)? (?:listen(?: to)?|hear|play) ?)?/, '').replace(/ ?(?:on|from) (?:my|this|the) (?:computer|laptop|pc|mac|device|phone)$/, '') + ' '; q = q.replace(/ (?:on |in |from )?(?:the )?youtube(?:ে|তে|এ)?(?: গিয়ে| গিয়ে)?(?= )/g, ' '); const w = WHERE.exec(q); if (w) { browser = w[1]; q = q.replace(WHERE, ' '); } q = clean(q.replace(FILL, ''));
  if (/\b(game|games|chess|quiz|trick|role)\b|অ্যালার্ম|এলার্ম|\balarm\b|খেলা/.test(q)) return null; const a = o => [{ tool: 'play_music', args: { ...o, ...(browser ? { browser } : {}) } }];
  const n = /^(?:the |ওই )?(first|1st|second|2nd|third|3rd|fourth|4th|fifth|প্রথম|দ্বিতীয়|দ্বিতীয়|তৃতীয়|তৃতীয়)(?:টা|টি)?(?: (?:one|song|video|result|গান|গানটা))?$/.exec(q); if (n) return a({ which: NTH[n[1]] });
  if (/^(?:it|this|that|this one|that one|the song|this song|that song|it now|এটা|ওটা|ওইটা|এইটা|গানটা|সেটা)$/.test(q)) return a({ which: 1 });
  if (/\b(my (?:own )?(?:music|songs)|from my computer|offline songs?|downloaded songs?)\b|আমার (?:নিজের |কম্পিউটারের )গান/.test(q)) return a({ mine: true });
  if (!q || q.split(' ').every(x => EMPTY.test(x))) return a({});
  q = clean(q.replace(/^(?:(?:me|a|an|the|some|any|just|একটা|একটি|আমাকে|আমার জন্য) )+/, '').replace(/^(?:songs?|music|video) (?:called |named |of |by )?(?=\S)/, '').replace(/ ?(?:গানটা|গানটি)$/, ' গান').replace(/^গান /, '')); return q.length > 90 ? null : a({ query: q });
}
export function media(t, on) {
  t = t.replace(/^(?:(?:না|নাহ|no|nope|uh|um|yep|yes|yeah|আরে|হ্যাঁ|এই)[ ,]+)+/, '').replace(FILL, '');
  const nth = /^(?:open|click|click on|choose|select|start) (?:the )?(first|second|third|fourth)(?: (?:one|song|video|result))?(?:$|[ ,.])/.exec(t); if (nth && state.q && Date.now() - state.t < 9e5) return [{ tool: 'play_music', args: { which: NTH[nth[1]] } }];
  const c = d => [{ tool: 'control_music', args: { action: d } }], it = '(?: (?:the |this |that )?(?:music|song|it|video|this|playing|track))?', M = on || MW.test(t);
  if (M) {
    if (new RegExp('^(?:pause|hold)' + it + '$').test(t) || /^(?:গান\S* )?(?:থামাও|থামা|থাম|পজ)(?: ?কর\S*)?$/.test(t)) return c('pause');
    if (new RegExp('^(?:stop|turn off|close|end|shut off)' + it + '(?: off)?$').test(t) || /^(?:গান\S* )(?:বন্ধ|অফ)(?: ?(?:কর|দা|দে)\S*)*$/.test(t) || (on && /^(?:বন্ধ|অফ)(?: ?কর\S*)?$/.test(t))) return c('stop');
    if (/^(?:play |change (?:to )?)?(?:the )?(?:next|another|a different|different)(?: (?:song|one|track|music|video))?$|^(?:skip|change)(?: (?:it|this|the song|this song|song))?$|^(?:পরের|অন্য|আরেকটা|নেক্সট)(?:টা)?(?: গান\S*)?(?: ?(?:দাও|চালাও|প্লে|বাজাও|শোনাও|কর\S*))*$/.test(t)) return c('next');
    if (/^(?:play )?(?:the )?(?:previous|last)(?: (?:song|one|track))?$|^go back a song$|^আগের(?:টা)?(?: গান\S*)?(?: ?(?:দাও|চালাও|প্লে|বাজাও))*$/.test(t)) return c('previous');
  }
  if (on) {
    if (/^(?:play|resume|continue|unpause|keep playing|continue playing|start again|আবার চালাও|চালাও|চালু করো)(?: (?:it|the music|the song|music|again))?$/.test(t)) return c('resume');
    if (/^(?:louder|a bit louder|turn (?:it |the music |the volume |the sound )?up|volume up|increase (?:the )?(?:volume|sound))$|^(?:গান\S* |ভলিউম |সাউন্ড |আওয়াজ |আওয়াজ |শব্দ )?(?:একটু )?(?:বাড়াও|বাড়াও|বাড়িয়ে দাও|বাড়িয়ে দাও|জোরে)$/.test(t)) return c('louder');
    if (/^(?:quieter|softer|lower|turn (?:it |the music |the volume |the sound )?down|volume down|(?:decrease|lower) (?:the )?(?:volume|sound))$|^(?:গান\S* |ভলিউম |সাউন্ড |আওয়াজ |আওয়াজ |শব্দ )?(?:একটু )?(?:কমাও|কমিয়ে দাও|কমিয়ে দাও|আস্তে)$/.test(t)) return c('quieter');
  }
  const s = (action, value) => [{ tool: 'control_computer', args: { action, ...(value != null ? { value } : {}) } }], V = '(?:ভলিউম|সাউন্ড|আওয়াজ|আওয়াজ|শব্দ)(?:টা)? (?:একটু )?'; let m;
  if (/^(?:turn (?:the )?(?:volume|sound) up|volume up|increase (?:the )?(?:volume|sound)|make it louder|louder)$/.test(t) || new RegExp('^' + V + '(?:বাড়|বাড়)').test(t)) return s('volume_up');
  if (/^(?:turn (?:the )?(?:volume|sound) down|volume down|(?:decrease|lower|reduce) (?:the )?(?:volume|sound)|make it quieter|quieter)$/.test(t) || new RegExp('^' + V + 'কম').test(t)) return s('volume_down');
  if ((m = /^(?:set |make |put )?(?:the )?(?:volume|sound)(?: level)? (?:to |at )?(\d{1,3})(?: ?%| percent)?$/.exec(t))) return s('set_volume', Math.min(100, +m[1]));
  if (/^mute(?: (?:it|the sound|the computer|my computer))?$|^(?:সাউন্ড|মিউট)(?: ?(?:বন্ধ|অফ))? কর\S*$/.test(t)) return s('mute'); if (/^unmute(?: (?:it|the sound|the computer|my computer))?$|^(?:সাউন্ড চালু|আনমিউট) কর\S*$/.test(t)) return s('unmute');
  if (/^(?:take |capture )?(?:a |the )?(?:screen ?shot|picture of (?:the|my) screen)$|^(?:একটা )?স্ক্রিন ?শট(?: ?(?:নাও|তোলো|তুলো|দাও|নিয়ে|কর\S*))*$/.test(t)) return s('screenshot');
  if (/^lock (?:the |my )?(?:screen|computer|pc|mac|laptop)$|^(?:কম্পিউটার|স্ক্রিন|পিসি|ল্যাপটপ)(?:টা)? লক/.test(t)) return s('lock_screen');
  if (/^(?:turn on |switch to |enable |use )?(?:the )?dark mode(?: on)?$|^ডার্ক মোড (?:অন|চালু)/.test(t)) return s('dark_mode'); if (/^(?:turn off (?:the )?dark mode|(?:turn on |switch to |enable |use )?(?:the )?light mode(?: on)?|dark mode off)$|^ডার্ক মোড (?:অফ|বন্ধ)/.test(t)) return s('light_mode');
  // Play something, also as the last part of "open Chrome, search YouTube and play ...".
  const W = '(?:the |a |my )?(?:google chrome(?: beta)?|chrome(?: beta)?|brave|safari|firefox|edge|browser|youtube)(?: beta)?', pre = new RegExp(`^(?:(?:open|launch|start|search|search on|go to|use|in|on)(?: up)? ${W}[ ,;.]*(?:(?:and|then|and then|to)[ ,]*)*)+(?=play |put on )`).exec(t);
  let b = ''; if (pre) { b = WHERE.exec(' ' + pre[0])?.[1] || ''; t = t.slice(pre[0].length).replace(FILL, ''); }
  if ((m = /^(?:play|put on|start playing|listen to|i (?:want|wanna|would like|need)(?: to| you to)? (?:listen(?: to)?|hear|play))(?: (.*))?$/.exec(t))) { if (/ and (?:open|search|write|set|remind|send|make|create|tell)\b/.test(m[1] || '')) return null; return play((m[1] || '') + (b ? ' in ' + b : '')); }
  if ((m = /^প্লে\S*(?: ?কর\S*)? (.+)$/.exec(t))) return play(m[1]);
  if ((m = /^(.*?) ?(প্লে\S*|বাজা\S*|বাজি\S*|চালা\S*|ছাড়\S*|ছাড়\S*|শোনা\S*|শুনা\S*|লাগা\S*|চালু|শুনতে চাই|শুনবো?|শুনব|দাও)(?: ?(?:কর|দা|দে|দি|তো|না)\S*)*$/.exec(t)) && (MW.test(m[1]) || /^(?:প্লে|বাজ)/.test(m[2]))) return play(m[1]);
  return null;
}
/** Returns [{tool, args}] or null when the brain should handle it. */
const HOUSE_APP = /\s*(?:in|on|with|using|to)? ?(?:the )?(?:adobe )?(illustrator|illustrater|illustration|photoshop|inkscape|affinity designer|coreldraw|gimp|krita|ইলাস্ট্রেটর|ইলাস্ট্রেটার|ইলাস্ট্রেটরে|ফটোশপ|ফটোশপে)(?: app)?(?=[ ,.]|$)/i;
/** "In Illustrator, open a page and draw a red car" */
export function drawing(t) {
  let app = ''; const h = HOUSE_APP.exec(' ' + t); if (h) { app = /photo|ফটো/i.test(h[1]) ? 'photoshop' : /illus|ইলাস/i.test(h[1]) ? 'illustrator' : h[1]; t = clean((' ' + t).replace(HOUSE_APP, ' ')).replace(/^[, ]+/, ''); } const o = app ? { app } : {}; t = t.replace(FILL, '');
  if (app && /^(?:please )?(?:open|create|make|add|start)(?: up)? (?:a |an |one )?(?:new |blank |empty )*(?:page|document|artboard|canvas|file)$/.test(t)) return [{ tool: 'draw', args: { what: 'blank page', ...o } }];
  const m = /^(?:(?:open|create|make|start|launch)(?: up)? ?(?:(?:a |an |the )?(?:new |blank |empty )*(?:page|document|artboard|canvas|file))?[ ,;.]*(?:(?:and|then)[ ,]*)*)?(?:draw|sketch|paint)(?: me)? (.+?)(?: for me| please| now)*$/.exec(t) || /^(.+?) ?(?:আঁকো|আঁক|আকো|এঁকে|একে|ড্র)(?: ?(?:কর|দা|দে|দি|তো)\S*)*$/.exec(t); if (!m) return null;
  const what = m[1].replace(/^(?:a |the )?(.+?)[,.] (?:a |any )?random (?:shape|one)$/, 'random shape'), k = known(what); if (k.shape) return [{ tool: 'draw', args: { what: [k.color, k.shape].filter(Boolean).join(' '), ...o } }];
  return what.split(' ').length > 9 || /\b(conclusions?|attention|cards?|charts?|graphs?|money|lots?|comparison|it|that|this|from|about|file|document)\b|ফাইল|এটা|ওটা/.test(what) ? null : [{ tool: 'draw', args: { what: what.replace(/^(?:a|an|the|একটা|একটি) /, ''), ...o } }];
}
const KEYS = [[/^(?:undo|undo (?:it|that|this))$|^আনডু(?: কর\S*)?$/, 'cmd+z', 'Undone.', 'আগের মতো করে দিলাম।'], [/^redo(?: it| that)?$/, 'cmd+shift+z', 'Redone.', 'আবার করে দিলাম।'], [/^(?:press |hit )?save(?: it| this| the file| the document)?$|^সেভ কর\S*$/, 'cmd+s', 'Pressed save.', 'সেভ চাপলাম।'], [/^select all$/, 'cmd+a', 'Selected everything.', 'সব সিলেক্ট করলাম।'], [/^copy(?: it| this| that)?$|^কপি কর\S*$/, 'cmd+c', 'Copied.', 'কপি করলাম।'], [/^paste(?: it| here| this)?$|^পেস্ট কর\S*$/, 'cmd+v', 'Pasted.', 'পেস্ট করলাম।'], [/^(?:press |hit )(?:the )?enter(?: key)?$|^send it$|^এন্টার চাপ\S*$|^(?:এটা )?পাঠাও$/, 'enter', 'Pressed Enter.', 'এন্টার চাপলাম।']];
export async function parse(text, music = false) {
  { const r = remind(text); if (r) return [{ tool: 'add_reminder', args: r, say: said(r) }]; }
  { let n = text.toLowerCase().replace(/[“”"']/g, ' '); for (const [r, w] of BN) n = n.replace(r, w); const m = message.parse(n, text); if (m) { if (m.browser) { const b = await findApp(m.browser); if (b) Object.assign(again, { at: Date.now(), browser: m.browser = b.name }); } else if (m.name && !m.again && again.browser && Date.now() - again.at < 9e5) m.browser = again.browser; return [{ tool: 'message_person', args: m }]; } }
  const ty = /^\W*(?:(?:heer|please|now|okay|ok|so|just|can you)[ ,]+)*type(?: in| out)?[: ]+["“]?(.+?)["”]?(?:[, ]+(?:and|then)(?: then)? (send)(?: it)?| (?:and|then) (?:press|hit) (enter))?[.।]?$/i.exec(text.trim()); if (ty && !/^(?:of|a |an |the )/i.test(ty[1])) return [{ tool: 'type_text', args: { text: ty[1], ...(ty[2] || ty[3] ? { press_enter: true } : {}) } }];
  const tb = /^\W*(?:(?:হীর|এখন|তুমি|একটু|আচ্ছা|ওকে)[ ,]+)*টাইপ(?: ?কর\S*)?[: ,]+["“]?(.+?)["”]?(?:[, ]+(?:আর|এবং|তারপর) (?:সেন্ড|সেন্ট|পাঠা)\S*(?: ?(?:কর|দা|দে)\S*)?)?[।.]?$/.exec(text.trim()); if (tb) return [{ tool: 'type_text', args: { text: tb[1], ...(/(?:আর|এবং|তারপর) (?:সেন্ড|সেন্ট|পাঠা)/.test(text) ? { press_enter: true } : {}) } }];
  let t = clean(text.toLowerCase().replace(/[“”"']/g, ' ')); { const l = t.split(/[.?!।]+ /).at(-1); if (l !== t && l.length < 140) { const d = drawing(l.replace(FILL, '').replace(FILL, '')); if (d) return d; } }
  if (t.length > 240) return null;
  for (const [r, w] of BN) t = t.replace(r, w); t = t.replace(FILL, '').replace(FILL, '').replace(/ওপেন (?=[a-z])/g, 'open ');
  if (t.length > 140 || t.split(' ').length > 24) return null;
  { const PET = '(?:the |my |your |a |heer |desktop )*(?:pet|pat|pets|kitty|cat|cat pet|pet cat)(?: (?:on|in|to) (?:the |my )?(?:desktop|screen))?'; if (new RegExp('^(?:open|show|start|launch|turn on|bring|enable|wake up|call)(?: up| me| back)* ' + PET + '(?: back)?(?: please| now)*$').test(t) || /^(?:পেট|প্যাট|বিড়াল|বিড়াল|ক্যাট)(?:টা|টি)? ?(?:ওপেন|খোল|খুল|চালু|দেখা|আন|ডাক)/.test(t)) return [{ tool: 'desktop_cat', args: { show: true }, say: ['Here is your cat.', 'এই যে তোমার বিড়াল।'] }]; if (new RegExp('^(?:close|hide|stop|turn off|remove|disable|put away)(?: up)? ' + PET + '(?: please| now)*$').test(t) || /^(?:পেট|প্যাট|বিড়াল|বিড়াল|ক্যাট)(?:টা|টি)? ?(?:বন্ধ|সরা|লুকা|ক্লোজ)/.test(t)) return [{ tool: 'desktop_cat', args: { show: false }, say: ['The cat is hidden.', 'বিড়ালটা লুকিয়ে রাখলাম।'] }];
    const z = v => [{ tool: 'desktop_cat', args: { size: v }, say: v === 'bigger' ? ['She is bigger now.', 'বড় করে দিলাম।'] : ['She is smaller now.', 'ছোট করে দিলাম।'] }], B = '^(?:পেট|প্যাট|বিড়াল|বিড়াল|ক্যাট)(?:টা|টি|ের|টার)?(?: সাইজ)? ?(?:একটু |আরো |আরও )*';
    if (new RegExp('^make ' + PET + ' (?:a (?:bit|little) |much )?(?:bigger|larger|big)$').test(t) || new RegExp(B + '(?:বড়|বড়)').test(t)) return z('bigger'); if (new RegExp('^make ' + PET + ' (?:a (?:bit|little) |much )?(?:smaller|small)$').test(t) || new RegExp(B + 'ছোট').test(t)) return z('smaller'); }
  const dr = drawing(t); if (dr) return dr; const ky = KEYS.find(([r]) => r.test(t)); if (ky) return [{ tool: 'press_keys', args: { keys: ky[1] }, say: ky.slice(2) }];
  let md = media(t, music), q; if (!md && /[.?!।] /.test(t)) { md = media(clean(t.split(/[.?!।]+ /).at(-1)).replace(FILL, ''), music); if (md && md[0].tool !== 'play_music') md = null; } if (md) return md;
  if ((q = /^(?:close|quit|exit) (?:the |my )?(.+?)(?: app| application)?$/.exec(t) || /^(.+?)(?: ?টা| ?টি)? ?(?:অ্যাপ )?(?:বন্ধ|ক্লোজ)(?: ?(?:কর|দা|দে)\S*)+$/.exec(t)) && !/^(?:it|this|that|tab|the tab|window|door|এটা|ওটা|সব)$/.test(q[1])) { const x = await findApp(q[1]); return x && !x.browser ? [{ tool: 'close_app', args: { name: x.name } }] : null; }
  const B = '(google chrome beta|chrome beta|google chrome|chrome|brave|safari|firefox|edge)', fresh = Date.now() - again.at < 9e5;
  { const m = new RegExp(`^(?:(?:open|do)(?: it| that)? )?(?:in|on|with|using) (?:my |the )?${B}$`).exec(t); if (m && again.site && Date.now() - again.at < 18e4) { const b = await findApp(m[1]); if (b) { again.browser = b.name; return [{ tool: 'open_website', args: { ...again.site, browser: b.name } }]; } } }
  t = t.replace(new RegExp(`^(?:in|on|with|using) (?:my |the )?${B}[ ,]+(?=\\S)`), 'open $1 and ').replace(/(^| )(?:in|on) (?:my |the )?(youtube|google|facebook|wikipedia)[ ,]+(?:then |and |please )?(?:search|find|look up)(?: for| like)? /g, '$1and search on $2 ').replace(/^and /, '').replace(/^(open \S+(?: beta)?) (?=(?:and )?search on )/, '$1 and ').replace(/ and and /g, ' and ').replace(/[ ,]+(?:and|then|এবং|আর|তারপর)$/, '');
  const parts = t.split(/\s*(?:,|;| and then | and | then | এবং | আর | তারপর )\s*/).map(clean).filter(Boolean), out = []; let browser = '';
  for (let p of parts) {
    p = p.replace(FILL, '').trim(); let m; if (!p) continue;
    if ((m = new RegExp(`^(open )?(.+?) (?:in|on|with|using) (?:my |the )?${B}$`).exec(p)) && !/^(?:search|google|look up)/.test(p)) { const b = await findApp(m[3]); if (!b) return null; browser = b.name; p = (m[1] || 'open ') + m[2]; }
    else if (m = new RegExp(`^(open )?${B}(?:ে|এ|তে)? (?=\\S)(?!ওপেন|খোল|খুল|চালু|open|app|browser|beta|tab|টা)`).exec(p)) { const b = await findApp(m[2]); if (!b) return null; browser = b.name; p = (m[1] || '') + p.slice(m[0].length); }
    const search = q => { q = clean(q).replace(/^(for|about) /, ''); if (!q) return false; if (/^(?:youtube|facebook|google|gmail|wikipedia)$/.test(q)) { const l = out.at(-1); if (l?.app && browser && l.args.name === browser) out.pop(); out.push({ tool: 'open_website', args: { site: q, ...(browser ? { browser } : {}) } }); return true; } const last = out.at(-1), s = last?.tool === 'open_website' && !last.args.query ? last.args.site : 'google'; if (last && (last.app || last.tool === 'open_website') && !last.args.query) out.pop(); out.push({ tool: 'open_website', args: { site: s, query: q, ...(browser ? { browser } : {}) } }); return true; };
    if ((m = /^(?:search|google|look up)(?: (?:on|in) (youtube|google|facebook|wikipedia))? (.+?)(?: (?:on|in)(?: my| the)? (youtube|google|facebook|wikipedia|chrome|brave|safari|firefox|browser))?$/.exec(p))) { m[2] = m[2].replace(/^(?:for|like|about) /, ''); const w = m[1] || m[3];
      if (!w && !/^google/.test(p) && /^(?:(?:for|on|in) )?(?:(?:the )?(?:web|internet|net|online)\b|what|who|when|where|why|how|which|is |are |does |did )/.test(m[2])) return null; // wants an answer, not a browser tab: the brain searches and tells them
      if (w && /chrome|brave|safari|firefox/.test(w)) browser = w; else if (w && w !== 'browser') out.push({ tool: 'open_website', args: { site: w } }); if (!search(m[2])) return null; continue; }
    if ((m = /^(youtube|google|facebook|wikipedia)(?:ে|তে|এ)? (.+?) ?(?:সার্চ|খোঁজ|খুঁজ)(?: ?(?:কর|দা|দে|ো|ে)\S*)*(?: দাও| দে)?$/.exec(p))) { out.push({ tool: 'open_website', args: { site: m[1] } }); if (!search(m[2])) return null; continue; }
    m = /^(?:open|launch|start|run)(?: up)? (?:the |my |a |an )?(.+?)(?: (?:app|application|for me|now|please|website|site))*$/.exec(p) || /^(.+?)(?: ?টা| ?টি)? ?(?:অ্যাপ |অ্যাপটা |ওয়েবসাইট )?(?:ওপেন|খোলো|খোল|খুলো|খুলে|চালু|চালাও|open)(?: ?(?:কর|দা|দি|দে|ো)\S*)*$/.exec(p); if (!m && out.length && p.split(' ').length < 4) m = [p, p]; if (!m) return null; // "open Facebook and YouTube"
    const x = clean(m[1]).replace(/ (টা|টি)$/, '').replace(/^(?:the |my |a |an )/, '').replace(/^(\S.*) browser$/, '$1'); if (TAB.test(x)) { const last = out.at(-1); if (last?.app) out.pop(); out.push({ tool: 'open_website', args: { site: 'google', ...(browser ? { browser } : {}) }, tab: true }); continue; }
    if (/ (in|on|with|using|file|folder|named|called|from|about|ফাইল|ফোল্ডার)( |$)/.test(x + ' ') || x.split(' ').length > 4) return null;
    const app = await findApp(x), S = site(x); if (app && /^(youtube|facebook|google|gmail|instagram|messenger)$/.test(x) === false) { if (app.browser || /chrome|brave|safari|firefox|edge|opera|browser/i.test(app.name)) browser = app.browser ? '' : app.name; out.push({ tool: 'open_app', args: { name: app.browser ? 'browser' : app.name }, app: true }); }
    else if (S.known && !/^Google results/.test(S.label)) { const last = out.at(-1); if (last?.app && browser && last.args.name === browser) out.pop(); out.push({ tool: 'open_website', args: { site: x, ...(browser ? { browser } : {}) } }); }
    else return null;
  }
  if (!out.length || out.length > 4) return null;
  // Opening a browser and then a page in it is one step, not two.
  for (let i = out.length - 1; i > 0; i--) if (out[i].tool === 'open_website' && out[i - 1].app && out[i].args.browser === out[i - 1].args.name) out.splice(i - 1, 1);
  for (let i = out.length - 1; i > 0; i--) if (out[i].tool === 'open_website' && out[i - 1].tool === 'open_website' && out[i].args.query && !out[i - 1].args.query && out[i].args.site === out[i - 1].args.site) out.splice(i - 1, 1);
  const w = out.findLast(c => c.tool === 'open_website');
  for (const c of out) if (c.tool === 'open_website' && !c.args.browser && !browser && fresh && again.browser) c.args.browser = again.browser;
  if (w || browser) Object.assign(again, { at: Date.now(), browser: browser || (fresh ? again.browser : ''), site: w ? { site: w.args.site, ...(w.args.query ? { query: w.args.query } : {}) } : again.site });
  return out;
}
const again = { at: 0, browser: '', site: null }; // so "search Rahim on Facebook" stays in the browser used a moment ago
const SAYS = { pause: ['Paused.', 'থামালাম।'], resume: ['Playing again.', 'আবার চালাচ্ছি।'], stop: ['Okay, music off.', 'ঠিক আছে, গান বন্ধ।'], next: ['Next one.', 'পরেরটা দিচ্ছি।'], previous: ['Going back one.', 'আগেরটা দিচ্ছি।'], louder: ['Louder.', 'বাড়িয়ে দিলাম।'], quieter: ['Quieter.', 'কমিয়ে দিলাম।'], volume_up: ['Turned it up.', 'বাড়িয়ে দিলাম।'], volume_down: ['Turned it down.', 'কমিয়ে দিলাম।'], mute: ['Sound is off.', 'শব্দ বন্ধ করলাম।'], unmute: ['Sound is on.', 'শব্দ চালু করলাম।'], screenshot: ['Done, the screenshot is saved.', 'স্ক্রিনশট সেভ করে দিলাম।'], lock_screen: ['Locked.', 'লক করে দিলাম।'], dark_mode: ['Dark mode is on.', 'ডার্ক মোড চালু।'], light_mode: ['Light mode is on.', 'লাইট মোড চালু।'] };
export function reply(cmds, bn, out = '') {
  const c0 = cmds[0]; if (c0.tool === 'message_person') return message.reply(bn); if (c0.say) return c0.say[bn ? 1 : 0]; if (c0.tool === 'type_text') return bn ? 'লিখে দিলাম।' : c0.args.press_enter ? 'Typed and sent.' : 'Typed it.';
  if (c0.tool === 'draw') { const w = c0.args.what, there = / in ([^.]+)\./.exec(out)?.[1]; return w === 'blank page' ? (bn ? 'নতুন পেজ খুললাম।' : 'Your new page is ready.') : bn ? 'এঁকে দিলাম, দেখো।' : `Done. I drew a ${w}${there ? ' in ' + there.replace(/^Adobe /, '') : ''}.`; }
  if (c0.tool === 'play_music') { const t = /"(.+)"/.exec(out)?.[1] || 'it'; if (/in the browser/.test(out)) return bn ? `"${t}" ব্রাউজারে চালাচ্ছি, এটা অন্য অ্যাপে চলে না।` : `Playing ${t} in your browser. It is not allowed in other apps.`; return bn ? `"${t}" চালাচ্ছি।` : `Playing ${t}.`; }
  if (c0.tool === 'close_app') return bn ? `${c0.args.name} বন্ধ করে দিলাম।` : `Closed ${c0.args.name}.`; if (c0.args.action === 'set_volume') return bn ? `ভলিউম ${c0.args.value}% করে দিলাম।` : `Volume is at ${c0.args.value}%.`; if (SAYS[c0.args.action]) return SAYS[c0.args.action][bn ? 1 : 0];
  const n = c => c.tab ? (bn ? 'নতুন ট্যাব' : 'a new tab') : c.args.query ? '' : (c.args.name || c.args.site).replace(/^(Google|Microsoft) (?=\S)/, '').replace(/^\w/, x => x.toUpperCase()), q = cmds.find(c => c.args.query), L = cmds.map(n).filter(Boolean);
  if (q) return bn ? `এই যে, "${q.args.query}" সার্চ করে দিলাম।` : `Here you go, I searched for ${q.args.query}.`;
  return bn ? `${L.join(' আর ')} খুলে দিলাম।` : `${L.join(' and ').replace(/^a /, 'A ')} ${L.length > 1 ? 'are' : 'is'} open.`;
}
