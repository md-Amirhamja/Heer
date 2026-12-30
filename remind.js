// Understands "remind me tomorrow at 7 am to ..." in English and Bangla, at once and without the brain.
const clean = s => s.replace(/[।.!?,]+$/g, '').replace(/\s+/g, ' ').trim();
export const digits = s => String(s).replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d));
const FILL = /^(?:(?:hey|hi|ok|okay|so|now|please|just|then|and|also|can you|could you|will you|i say(?: to)?|i said|i want you to|you|heer|boss|yes|আচ্ছা|ঠিক আছে|এখন|তো|প্লিজ|একটু|হীর|হেই|হে|তুমি|আমার জন্য|তাহলে|এবার|শোনো|ওকে|হ্যাঁ|বস)[ ,]+)+/i, TAIL = /(?: (?:please|for me|now|right now|heer|প্লিজ|তো|এখন|একটু))+$/;
const DO = '(?: ?(?:কর|দা|দে|দি|নাও|না|তো|ফেল)[^ ]*)*$';
const NUM = { এক: 1, একটা: 1, দুই: 2, দুটা: 2, দুইটা: 2, তিন: 3, তিনটা: 3, চার: 4, চারটা: 4, পাঁচ: 5, পাঁচটা: 5, ছয়: 6, ছয়: 6, ছয়টা: 6, ছয়টা: 6, সাত: 7, সাতটা: 7, আট: 8, আটটা: 8, নয়: 9, নয়: 9, নয়টা: 9, নয়টা: 9, দশ: 10, দশটা: 10, এগারো: 11, এগারোটা: 11, বারো: 12, বারোটা: 12, পনেরো: 15, বিশ: 20, ত্রিশ: 30, তিরিশ: 30, চল্লিশ: 40, পঁয়তাল্লিশ: 45, পঁয়তাল্লিশ: 45, পঞ্চাশ: 50, one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty five': 45, half: .5 };
const num = w => w == null ? NaN : /^\d+(?:\.\d+)?$/.test(w) ? +w : NUM[w] ?? NUM[w.replace(/(?:টায়|টায়|টার|য়|য়)$/, 'টা')] ?? NaN;
const two = n => String(n).padStart(2, '0');
/** "7 am", "7:30 pm", "সকাল সাড়ে সাতটায়", "রাত ৯টা" -> {h, m} and the text that is left */
export function clock(t, now = new Date()) {
  t = ' ' + digits(t) + ' '; let m, h, min = 0, part = '';
  const P = /(সকাল|ভোর|দুপুর|বিকাল|বিকেল|সন্ধ্যা|রাত)[^ ]*/.exec(t); if (P) part = P[1];
  if ((m = /(?:^| )(?:at )?(\d{1,2})(?:[:.](\d{2}))? ?(a\.?m\.?|p\.?m\.?)(?= )/i.exec(t))) { h = +m[1]; min = +(m[2] || 0); const pm = /^p/i.test(m[3]); if (h > 12) return null; h = h % 12 + (pm ? 12 : 0); }
  else if ((m = /(?:^| )(?:at )?(\d{1,2})[:.](\d{2})(?:টা|টায়|টায়)?(?= )/.exec(t)) || (m = /(?:^| )at (\d{1,2})(?: o'?clock)?(?= )/.exec(t)) || (m = /(?:^| )(\d{1,2}) ?(?:টা|টায়|টায়|টার)(?= )/.exec(t))) { h = +m[1]; min = +(m[2] || 0); }
  else if ((m = /(?:^| )(সাড়ে|সাড়ে|সোয়া|সোয়া|পৌনে)? ?(এক|দুই|দুট|তিন|চার|পাঁচ|ছয়|ছয়|সাত|আট|নয়|নয়|দশ|এগারো|বারো|\d{1,2}) ?টা(?:য়|য়|র)?(?= )/.exec(t))) { h = num(m[2] === 'দুট' ? 'দুই' : m[2]); }
  else if (/\bnoon\b/.test(t)) { m = /\bnoon\b/.exec(t); h = 12; } else if (/\bmidnight\b/.test(t)) { m = /\bmidnight\b/.exec(t); h = 0; } else return null;
  const q = /(সাড়ে|সাড়ে|সোয়া|সোয়া|পৌনে) ?[^ ]*$/.exec(t.slice(0, m.index + m[0].length)); if (q) { if (/^সা/.test(q[1])) min = 30; else if (/^সো/.test(q[1])) min = 15; else { h -= 1; min = 45; } }
  if (h > 23 || min > 59 || h < 0) return null; let left = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/(সাড়ে|সাড়ে|সোয়া|সোয়া|পৌনে)(?= )/, ' ');
  if (part && h <= 12) { if (/দুপুর/.test(part)) h = h < 6 ? h + 12 : h; else if (/বিক|সন্ধ/.test(part)) h = h % 12 + 12; else if (part === 'রাত') h = h === 12 ? 0 : h >= 6 ? h + 12 : h; else h = h % 12; }
  else if (h <= 12 && h > 0 && !/[ap]\.?m/i.test(m[0]) && !part) { const e = /\b(morning|evening|afternoon|night|tonight)\b/.exec(t)?.[1]; if (e) { h = e === 'morning' ? h % 12 : e === 'night' && (h === 12 || h < 5) ? h % 12 : h % 12 + 12; } }
  left = left.replace(/(?:সকাল|ভোর|দুপুর|বিকাল|বিকেল|সন্ধ্যা|রাত)[^ ]*|\b(?:in the (?:morning|evening|afternoon)|at night|tonight)\b/g, ' '); return { h, m: min, sure: !!part || /[ap]\.?m|:/i.test(m[0]) || /morning|evening|afternoon|night/.test(t), left: clean(left) };
}
/** "5 minutes", "এক ঘণ্টা", "half an hour" -> seconds and what is left */
export function span(t) {
  t = ' ' + digits(t) + ' '; const U = [[/(half an hour|আধা? ?ঘ[ণন্][^ ]*)/, 1800], [/(দেড়|দেড়) ঘ[ণন্][^ ]*/, 5400]]; for (const [r, s] of U) if (r.test(t)) return { s, left: clean(t.replace(r, ' ')) };
  let s = 0; const left = t.replace(/(\d+(?:\.\d+)?|[^ \d]+) ?(hours?|hrs?|minutes?|mins?|seconds?|secs?|ঘণ্টা|ঘন্টা|মিনিট|সেকেন্ড)[^ ]*/g, (a, n, u) => { const v = num(n); if (!(v > 0)) return a; s += v * (/^(h|ঘ)/.test(u) ? 3600 : /^(m|ম)/.test(u) ? 60 : 1); return ' '; }); return s ? { s: Math.round(s), left: clean(left) } : null;
}
const local = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
/** When a reminder is meant. */
export function when(t, now = new Date()) {
  const day = /\b(day after tomorrow)\b|পরশু/.test(t) ? 2 : /\btomorrow\b|আগামী ?কাল|কালকে|(?:^| )কাল(?= )/.test(t) ? 1 : 0, rest = x => clean(x.replace(/\b(?:the )?day after tomorrow\b|\btomorrow\b|\btoday\b|পরশু|আগামী ?কাল(?:কে)?|কালকে|(?:^| )কাল(?= )|আজকে|(?:^| )আজ(?= )/g, ' '));
  const c = clock(t, now); if (c) { const d = new Date(now); d.setDate(d.getDate() + day); d.setHours(c.h, c.m, 0, 0); if (!day && d <= now) { if (!c.sure && c.h < 12 && c.h + 12 > now.getHours() + now.getMinutes() / 60) d.setHours(c.h + 12); if (d <= now) d.setDate(d.getDate() + 1); } return { at: local(d), left: rest(' ' + c.left + ' ') }; }
  const s = span(t); if (s) return { at: local(new Date(+now + s.s * 1000 + 30000)), left: rest(' ' + s.left + ' ') }; return null;
}
/** Returns { when, text } or null. */
export function remind(raw, now = new Date()) {
  let t = clean(digits(raw.normalize('NFC')).toLowerCase().replace(/[“”"]/g, ' ')); if (!t || t.length > 200) return null; const typed = clean(raw.normalize('NFC')), keep = s => { s = clean(s); const i = digits(typed).toLowerCase().indexOf(s); return i < 0 ? s : typed.substr(i, s.length); };
  t = t.replace(FILL, '').replace(FILL, '').replace(TAIL, ''); let m; if (/\b(?:every|daily|each)\b|প্রতিদিন|রোজ|প্রতি /.test(t)) return null;
  if ((m = /^(?:remind me|set (?:a )?reminder|add (?:a )?reminder)(?: (?:to|for|that|about)(?= ))?(?= |$) ?(.*)$/.exec(t)) || (m = /^(.*?) ?(?:মনে করি|মনে করায়|মনে করায়|মনে করিয়ে|মনে করিয়ে|রিমাইন্ড|রিমাইন্ডার)[^ ]*(?: ?(?:কর|দি|দা|দে|সেট)[^ ]*)*(?: (?:যে )?(.+))?$/.exec(t))) { const w = when(' ' + m[1] + ' ' + (m[2] || '') + ' ', now); if (!w) return null; const text = clean(w.left.replace(/(\S\S+?)(?:য়ের|য়ের|ের|র) কথা(?= |$)/, '$1').replace(/^(?:(?:to|at|in|on|for|that|about|and|me|আমাকে|আমারে) )+/, '').replace(/(?: (?:in|at|on|to|for|পরে|পর|এর|আমাকে|যে|কথা|এ))+$/, '').replace(/^(?:পরে|পর|আমাকে|যে) /, '').replace(/(?: at| in)(?= to )/, '').replace(/^to /, '')); return text ? { when: w.at, text: keep(text) } : null; }
  return null;
}
const HOUR = h => h < 4 ? 'রাত' : h < 6 ? 'ভোর' : h < 12 ? 'সকাল' : h < 16 ? 'দুপুর' : h < 18 ? 'বিকাল' : h < 20 ? 'সন্ধ্যা' : 'রাত';
/** What she says afterwards: [English, Bangla] */
export function said({ when: w, text }, now = new Date()) {
  const d = new Date(w), days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5), n = s => String(s).replace(/\d/g, x => '০১২৩৪৫৬৭৮৯'[x]), t = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return [`Okay, ${days === 1 ? 'tomorrow ' : days > 1 ? d.toLocaleDateString('en-GB', { weekday: 'long' }) + ' ' : ''}at ${t}: ${text}.`, `ঠিক আছে, ${days === 1 ? 'কাল ' : days === 2 ? 'পরশু ' : ''}${HOUR(d.getHours())} ${n(d.getHours() % 12 || 12)}টা${d.getMinutes() ? ` ${n(d.getMinutes())} মিনিটে` : 'য়'} মনে করিয়ে দেব: ${text}`];
}
