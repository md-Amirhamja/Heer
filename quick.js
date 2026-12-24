// Simple commands ("open Chrome", "ইউটিউবে গান সার্চ করো") run at once, without waiting for the brain.
// Anything not fully understood here goes to the brain as usual.
import { findApp, site } from './apps.js';
const BN = [[/গুগল ক্র?[ো]?ম|গুগোল ক্রোম|ক্রোম|ক্রম/g, 'chrome'], [/ব্রেভ/g, 'brave'], [/ফায়ার ?ফক্স|ফায়ার ?ফক্স/g, 'firefox'], [/সাফারি/g, 'safari'], [/ব্রাউজার/g, 'browser'], [/ই?উ?টিউব|ইউ টিউব/g, 'youtube'], [/ফেস ?বুক/g, 'facebook'], [/মেসেঞ্জার/g, 'messenger'], [/হোয়াটস ?অ্যাপ|হোয়াটস ?অ্যাপ|হোয়াটসঅ্যাপ/g, 'whatsapp'], [/ইনস্টাগ্রাম/g, 'instagram'], [/জি ?মেইল|জিমেল/g, 'gmail'], [/গুগল|গুগোল/g, 'google'], [/ক্যালকুলেটর/g, 'calculator'], [/ক্যালেন্ডার/g, 'calendar'], [/নোটপ্যাড/g, 'notepad'], [/নোটস?/g, 'notes'], [/সেটিংস?/g, 'settings'], [/ফটোশপ/g, 'photoshop'], [/ওয়ার্ড|ওয়ার্ড/g, 'word'], [/এক্সেল/g, 'excel'], [/পাওয়ার ?পয়েন্ট|পাওয়ার ?পয়েন্ট/g, 'powerpoint'], [/স্পটিফাই/g, 'spotify'], [/টেলিগ্রাম/g, 'telegram'], [/চ্যাট ?জিপিটি/g, 'chatgpt'], [/উইকিপিডিয়া|উইকিপিডিয়া/g, 'wikipedia'], [/ম্যাপস?/g, 'maps']];
const TAB = /^(?:(?:a|an|one|another|new|blank|empty|একটা|একটি|একতি|এক|নতুন|আরেকটা|new) )*(?:tab|ট্যাব|ট্যাপ|টাব|টাপ)$/;
const FILL = /^(?:(?:hey|ok|okay|so|now|right now|please|just|then|and|also|can you|could you|will you|i say(?: to)?|i said|i want you to|you|heer|boss|আচ্ছা|ঠিক আছে|এখন|তো|প্লিজ|একটু|হীর|তুমি|আমার|আমার জন্য|তাহলে|হচ্ছে|এবার)[ ,]+)+/i;
const clean = s => s.replace(/[।.!?,]+$/g, '').replace(/\s+/g, ' ').trim();
/** Returns [{tool, args}] or null when the brain should handle it. */
export async function parse(text) {
  let t = clean(text.toLowerCase().replace(/[“”"']/g, ' ')); if (t.length > 140 || t.split(' ').length > 22) return null;
  for (const [r, w] of BN) t = t.replace(r, w); t = t.replace(FILL, '').replace(FILL, '');
  const parts = t.split(/\s*(?:,|;| and then | and | then | এবং | আর | তারপর )\s*/).map(clean).filter(Boolean), out = []; let browser = '';
  for (let p of parts) {
    p = p.replace(FILL, '').trim(); let m;
    const search = q => { q = clean(q).replace(/^(for|about) /, ''); if (!q) return false; const last = out.at(-1), s = last?.tool === 'open_website' && !last.args.query ? last.args.site : 'google'; if (last && (last.app || last.tool === 'open_website') && !last.args.query) out.pop(); out.push({ tool: 'open_website', args: { site: s, query: q, ...(browser ? { browser } : {}) } }); return true; };
    if ((m = /^(?:search|google|look up)(?: (?:on|in) (youtube|google|facebook|wikipedia))? (.+?)(?: (?:on|in) (youtube|google|facebook|wikipedia|chrome|brave|safari|firefox|browser))?$/.exec(p))) { const w = m[1] || m[3];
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
  return out.length && out.length < 5 ? out : null;
}
export function reply(cmds, bn) {
  const n = c => c.tab ? (bn ? 'নতুন ট্যাব' : 'a new tab') : c.args.query ? '' : (c.args.name || c.args.site).replace(/^(Google|Microsoft) (?=\S)/, '').replace(/^\w/, x => x.toUpperCase()), q = cmds.find(c => c.args.query), L = cmds.map(n).filter(Boolean);
  if (q) return bn ? `এই যে, "${q.args.query}" সার্চ করে দিলাম।` : `Here you go, I searched for ${q.args.query}.`;
  return bn ? `${L.join(' আর ')} খুলে দিলাম।` : `${L.join(' and ').replace(/^a /, 'A ')} ${L.length > 1 ? 'are' : 'is'} open.`;
}
