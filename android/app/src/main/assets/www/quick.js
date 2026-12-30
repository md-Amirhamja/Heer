// Simple orders are understood here at once, without the brain. English and Bangla, also when speech recognition wrote them a little wrong.
const clean = s => s.replace(/[।.!?,]+$/g, '').replace(/\s+/g, ' ').trim();
export const digits = s => String(s).replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d));
const BN = [[/\b(?:crome|chorme|krome)\b/g, 'chrome'], [/ক্রোম|ক্রম/g, 'chrome'], [/ই?উ?টিউব|ইউ টিউব/g, 'youtube'], [/ফে(?:ই|য়|য়)?স ?বু?ক/g, 'facebook'], [/মেসেঞ্জার/g, 'messenger'], [/হোয়াট?স ?অ্যাপ|হোয়াট?স ?অ্যাপ|হোয়াটসঅ্যাপ|ওয়াটস ?অ্যাপ|what'?s ?app/g, 'whatsapp'], [/ইনস্টাগ্রাম/g, 'instagram'], [/জি ?মেইল|জিমেল/g, 'gmail'], [/গুগল|গুগোল/g, 'google'], [/ক্যালকুলেটর/g, 'calculator'], [/ক্যালেন্ডার/g, 'calendar'], [/ক্যামেরা/g, 'camera'], [/সেটিংস?/g, 'settings'], [/টেলিগ্রাম/g, 'telegram'], [/ইমো(?![\u0980-\u09FF])/g, 'imo'], [/বিকাশ/g, 'bkash'], [/নগদ/g, 'nagad'], [/ম্যাপস?/g, 'maps'], [/গ্যালারি/g, 'gallery'], [/প্লে ?স্টোর/g, 'play store'], [/টিকটক/g, 'tiktok'], [/ফাইলস?/g, 'files'], [/ঘড়ি|ক্লক/g, 'clock']];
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
const tool = (tool, args = {}) => [{ tool, args }];
/** Returns [{tool, args}] or null when the brain should think about it. `last` is what she did a moment ago. */
export function parse(raw, { now = new Date(), playing = false } = {}) {
  let t = clean(digits(raw.normalize('NFC')).toLowerCase().replace(/[“”"]/g, ' ')); if (!t || t.length > 220) return null; const typed = clean(raw.normalize('NFC')), keep = s => { s = clean(s); const i = digits(typed).toLowerCase().indexOf(s); return i < 0 ? s : typed.substr(i, s.length); };
  for (const [r, w] of BN) t = t.replace(r, w); t = t.replace(FILL, '').replace(FILL, '').replace(TAIL, ''); let m;
  if (/^(?:don'?t|do not|never|how|why|should|if|who is|what if)\b|(?:কেন|কীভাবে|কিভাবে)(?= |$)/.test(t)) return null;
  // a sum
  { const s = t.replace(/^(?:what(?:'s| is)|how much is|calculate|solve|হিসাব কর[^ ]*) /, '').replace(/ ?(?:কত|কত হয়|কত হয়|=|equals|হিসাব কর[^ ]*)$/, '').replace(/ ?(?:plus|যোগ) ?/g, '+').replace(/ ?(?:minus|বিয়োগ|বিয়োগ) ?/g, '-').replace(/ ?(?:times|multiplied by|গুণ|গুন|[x×]) ?(?=[\d(])/g, '*').replace(/ ?(?:divided by|over|ভাগ|÷) ?/g, '/'); if (s.length < 80 && /^[\d\s+\-*/().,%^]+(?:% of [\d.,]+)?$/.test(s) && /\d\s*(?:[-+*/^]|% of)\s*[\d(]/.test(s) && !/^\d{1,4}[-/]\d{1,2}[-/]\d{1,4}$|^[+\d][\d-]{6,}$/.test(s)) return tool('calculate', { expression: s.trim() }); }
  // the cat
  if ((m = /^(show|open|call|bring|start|turn on|hide|close|stop|remove|turn off)(?: me| up| back)* (?:the |my |your |a |heer )*(?:cat|pet|kitty|pet cat)(?: back| please| on(?: the)? screen)*$/.exec(t)) || (m = /^(?:আমার |তোমার |একটা )?(?:বিড়াল|বিড়াল|পেট|ক্যাট)(?:টা|টি|টাকে|কে)? ?(আন|ডাক|দেখা|চালু|ওপেন|খোল|খুল|বন্ধ|সরা|লুকা|পাঠা)[^ ]*(?: ?(?:কর|দা|দে|দি|নি|ফেল)[^ ]*)*$/.exec(t))) return tool('cat', { show: !/hide|close|stop|remove|off|বন্ধ|সরা|লুকা|পাঠা/.test(m[1]) });
  // light, sound, camera
  if ((m = /^(?:turn |switch |put )?(on|off)? ?(?:the |my )?(?:torch|flash ?light|flash|light|টর্চ|ফ্ল্যাশ ?লাইট|ফ্লাশ ?লাইট|লাইট)(?:টা)?(?: ?(on|off|জ্বাল[^ ]*|জালা[^ ]*|চালু|অন|ওপেন|নিভা[^ ]*|নেভা[^ ]*|বন্ধ|অফ))?(?: ?(?:কর|দা|দে)[^ ]*)*$/.exec(t)) && (m[1] || m[2])) return tool('flashlight', { on: !/off|নিভ|নেভ|বন্ধ|অফ/.test(m[1] || m[2]) });
  if (/^(?:open (?:the )?camera|take (?:a |my )?(?:photo|picture|selfie)|camera (?:open|ওপেন|খোল|চালু)[^ ]*|(?:একটা )?(?:ছবি|সেলফি) (?:তোল|তুল)[^ ]*)(?: ?(?:কর|দা|দে)[^ ]*)*$/.test(t)) return tool('camera');
  if (/^(?:record|take|make) (?:a )?video$|^ভিডিও (?:কর|রেকর্ড)[^ ]*(?: ?(?:কর|দা)[^ ]*)*$/.test(t)) return tool('camera', { video: true });
  const V = '(?:volume|sound|ভলিউম|সাউন্ড|আওয়াজ|আওয়াজ|শব্দ)(?:টা)?';
  if ((m = new RegExp(`^(?:set |make |put )?(?:the )?${V}(?: level)? ?(?:to |at )?(\\d{1,3}) ?(?:%|percent|পার্সেন্ট)?${DO.slice(0, -1)}$`).exec(t))) return tool('volume', { action: 'set', value: Math.min(100, +m[1]) });
  if (new RegExp(`^(?:turn (?:the |it )?(?:${V} )?up|(?:increase|raise) (?:the )?${V}|${V} up|louder|(?:${V} )?(?:একটু )?(?:বাড়|বাড়|জোরে)[^ ]*)${DO}`).test(t)) return tool('volume', { action: 'up' });
  if (new RegExp(`^(?:turn (?:the |it )?(?:${V} )?down|(?:decrease|lower|reduce) (?:the )?${V}|${V} down|quieter|(?:${V} )?(?:একটু )?(?:কমা|কমি|আস্তে)[^ ]*)${DO}`).test(t)) return tool('volume', { action: 'down' });
  if (/^(?:full|max(?:imum)?) (?:volume|sound)$|^(?:volume|sound) (?:to )?(?:full|max(?:imum)?)$|^ফুল (?:ভলিউম|সাউন্ড)/.test(t)) return tool('volume', { action: 'max' });
  if (/^(?:mute|silent)(?: (?:it|the phone|my phone|phone|the sound))?$|^(?:সাউন্ড|মিউট)(?: (?:বন্ধ|অফ))? কর[^ ]*$/.test(t)) return tool('volume', { action: 'mute' }); if (/^unmute/.test(t)) return tool('volume', { action: 'unmute' });
  // time and prayer
  if (/^(?:what(?:'s| is)? the time|what time is it|time|the time|tell me the time|কয়টা বাজে|কয়টা বাজে|কটা বাজে|(?:এখন )?সময় কত|(?:এখন )?সময় কত|(?:এখন )?(?:কয়টা|কয়টা|কটা) বাজে?)(?: now| এখন)?$/.test(t)) return tool('tell_time');
  if (/^(?:what(?:'s| is)? (?:the )?date|what day is (?:it|today)|today'?s date|আজ(?:কে)? (?:কত তারিখ|কী বার|কি বার)|আজকের তারিখ(?: কত)?)(?: today)?$/.test(t)) return tool('tell_time', { date: true });
  if (/^(?:when is |what time is |what is )?(?:the )?next prayer(?: time)?$|^(?:পরের|পরবর্তী) নামাজ(?: কখন| কয়টায়| কয়টায়)?$|^(?:নামাজের সময়|নামাজের সময়)(?: কখন| বলো| কত)?$|^prayer times?(?: today)?$/.test(t)) return tool('prayer_times');
  if ((m = /^(?:i (?:have |just )?(?:prayed|finished|did)) (?:the |my )?(fajr|dhuhr|zuhr|johor|asr|maghrib|isha)|^(ফজর|যোহর|জোহর|আসর|মাগরিব|এশা|ইশা)(?:ের নামাজ| নামাজ)? (?:পড়|পড়|আদায়|আদায়)[^ ]*/.exec(t))) return tool('log_prayer', { prayer: { zuhr: 'dhuhr', johor: 'dhuhr', ফজর: 'fajr', যোহর: 'dhuhr', জোহর: 'dhuhr', আসর: 'asr', মাগরিব: 'maghrib', এশা: 'isha', ইশা: 'isha' }[m[1] || m[2]] || m[1] });
  if (/^i (?:just )?(?:drank|had) (?:a glass of |some )?water|^(?:আমি )?(?:এক গ্লাস )?পানি খে[^ ]*(?: ছি)?$/.test(t)) return tool('log_habit', { kind: 'water' });
  // timer, alarm, reminder
  if (/\btimer\b|টাইমার/.test(t)) { const s = span(t); return s && s.s <= 86400 ? tool('set_timer', { seconds: s.s }) : null; }
  if (/\balarm\b|^wake me(?: up)?\b|অ্যালার্ম|এলার্ম|আলার্ম|জাগিয়ে|জাগিয়ে|ডেকে (?:দিও|দাও|দিবে)/.test(t) && !/cancel|delete|remove|turn off|stop|বন্ধ|বাতিল|মুছ/.test(t)) { const c = clock(t, now); if (c) { let h = c.h; if (!c.sure && h && h <= 12) { const n = now.getHours() + now.getMinutes() / 60, a = h % 12, d = x => ((x + c.m / 60 - n) % 24 + 24) % 24; h = d(a) <= d(a + 12) ? a : a + 12; } return tool('set_alarm', { time: `${two(h)}:${two(c.m)}` }); } const s = span(t); if (s) { const d = new Date(+now + s.s * 1000); return tool('set_alarm', { time: `${two(d.getHours())}:${two(d.getMinutes())}` }); } return null; }
  if ((m = /^(?:remind me|set (?:a )?reminder|add (?:a )?reminder)(?: (?:to|for|that|about)(?= ))?(?= |$) ?(.*)$/.exec(t)) || (m = /^(.*?) ?(?:মনে করি|মনে করায়|মনে করায়|মনে করিয়ে|মনে করিয়ে|রিমাইন্ড|রিমাইন্ডার)[^ ]*(?: ?(?:কর|দি|দা|দে|সেট)[^ ]*)*(?: (?:যে )?(.+))?$/.exec(t))) { const w = when(' ' + m[1] + ' ' + (m[2] || '') + ' ', now); if (!w) return null; const text = clean(w.left.replace(/(\S\S+?)(?:য়ের|য়ের|ের|র) কথা(?= |$)/, '$1').replace(/^(?:(?:to|at|in|on|for|that|about|and|me|আমাকে|আমারে) )+/, '').replace(/(?: (?:in|at|on|to|for|পরে|পর|এর|আমাকে|যে|কথা|এ))+$/, '').replace(/^(?:পরে|পর|আমাকে|যে) /, '').replace(/(?: at| in)(?= to )/, '').replace(/^to /, '')); return text ? tool('add_reminder', { when: w.at, text: keep(text) }) : null; }
  // calls and messages
  const APP = '(whatsapp|messenger|imo|telegram|facebook|sms)';
  if ((m = /^(?:call|phone|ring|dial|give a call to|make a call to|call to)(?: (?:to|my))? (.+?)(?: on (?:the |my )?(?:phone|mobile|whatsapp))?$/.exec(t)) || (m = /^(.+?)(?:কে|রে|তে|এ)? ?(?:কল|ফোন|call|phone)(?: ?(?:কর|দা|দে|দি|লাগা)[^ ]*)+$/.exec(t))) { const n = clean(m[1]).replace(/^(?:আমার|একটা|a|the) /, '').replace(/ একটা$/, ''); return !n || n.split(' ').length > 4 || /^(?:me|me .*|it|him|her|back|আমাকে|তাকে|ওকে|camera|video)$/.test(n) ? null : tool('call_person', { name: keep(n) }); }
  if ((m = new RegExp(`^(?:send|sent|write|give)(?: (?:a|an|the))? (?:${APP} )?(?:message|msg|sms|text|মেসেজ)?(?: on ${APP})? ?to (.+?)(?: (?:on|in|by|via|through) ${APP})?(?: (?:saying|that|:)|[:,]) ?(.+)$`).exec(t))) return tool('send_message', { name: keep(m[3]), text: keep(m[5]), app: m[1] || m[2] || m[4] || '' });
  if ((m = new RegExp(`^(?:message|text|sms|whatsapp) (.+?)(?: (?:on|in|via) ${APP})?(?: (?:saying|that)|[:,]) ?(.+)$`).exec(t))) return tool('send_message', { name: keep(m[1]), text: keep(m[3]), app: m[2] || (/^whatsapp/.test(t) ? 'whatsapp' : '') });
  if ((m = new RegExp(`^(?:send|sent) (.+) to (.+?)(?: (?:on|in|by|via|through) ${APP})$`).exec(t))) return tool('send_message', { name: keep(m[2]), text: keep(m[1].replace(/^(?:a )?(?:message|msg|sms) /, '')), app: m[3] });
  if ((m = new RegExp(`^(?:${APP}(?:ে|এ)? )?(.+?)(?:কে|রে) (?:${APP}(?:ে|এ)? )?(?:একটা )?(?:মেসেজ|ম্যাসেজ|এসএমএস|sms)(?: ?(?:দা|দে|দি|পাঠা|কর|লেখ|লিখ)[^ ]*)+(?: যে)?[ :,]+(.+)$`).exec(t)) && !/^(?:আমা|তা|ও)$/.test(m[2])) return tool('send_message', { name: keep(m[2]), text: keep(m[4]), app: m[1] || m[3] || '' });
  // music
  const it = '(?: (?:the |this )?(?:music|song|it|video))?';
  if (new RegExp(`^(?:pause|hold)${it}$`).test(t) || /^(?:গান[^ ]* )?(?:থামাও|থামা|পজ)(?: ?কর[^ ]*)?$/.test(t)) return tool('control_music', { action: 'pause' });
  if (/^(?:stop|turn off) (?:the )?(?:music|song|video)$|^গান[^ ]* (?:বন্ধ|অফ)(?: ?(?:কর|দা|দে)[^ ]*)*$/.test(t)) return tool('control_music', { action: 'stop' });
  if (/^(?:play )?(?:the )?next(?: (?:song|one|track))?$|^skip(?: (?:it|this|the song|this song))?$|^(?:পরের|নেক্সট)(?:টা)? গান[^ ]*(?: ?(?:দা|চালা|বাজা)[^ ]*)*$/.test(t)) return tool('control_music', { action: 'next' });
  if (/^(?:play )?(?:the )?previous(?: (?:song|one|track))?$|^আগের(?:টা)? গান[^ ]*(?: ?(?:দা|চালা|বাজা)[^ ]*)*$/.test(t)) return tool('control_music', { action: 'previous' });
  if (/^(?:resume|continue)(?: (?:it|the music|the song|music|playing))?$/.test(t)) return tool('control_music', { action: 'resume' });
  const NOPLAY = /\b(game|games|chess|quiz|trick|role|store)\b|খেলা/, any = q => { q = clean(q.replace(/^(?:(?:me|a|an|the|some|any|একটা|একটি|কোনো) )+/, '').replace(/ (?:on|in|from) (?:youtube|spotify)$|^(?:on |in )?youtube(?:ে|তে)? |(?: গানটা| গানটি)$/, '')); return /^(?:songs?|music|good songs?|nice songs?|গান|গান টান|মিউজিক|সুন্দর গান|ভালো গান)?$/.test(q) ? '' : q.replace(/^(?:songs?|music) (?:by|of|called|named) /, ''); };
  if ((m = /^(?:play|put on|listen to|i want to (?:listen to|hear|play))(?: (.*))?$/.exec(t)) && !NOPLAY.test(t)) return tool('play_music', { query: keep(any(m[1] || '')) });
  if ((m = /^(.*?) ?(?:প্লে|বাজা|বাজি|চালা|ছাড়|ছাড়|শোনা|শুনা|লাগা)[^ ]*(?: ?(?:কর|দা|দে|দি|তো)[^ ]*)*$/.exec(t)) && /গান|মিউজিক|গজল|নাত|song|music/.test(m[1])) return tool('play_music', { query: keep(any(m[1])) });
  // places, weather, searching
  if ((m = /^(?:navigate|directions?|take me|show me the way|how do i get)(?: to)? (.+)$/.exec(t)) || (m = /^(.+?)(?:ে|তে|এ|য়|য়)? (?:যাওয়ার|যাওয়ার|যাবার) (?:রাস্তা|পথ)(?: ?(?:দেখা|বল|বের)[^ ]*)*$/.exec(t))) return tool('navigate', { place: keep(m[1]) });
  if ((m = /^(?:what(?:'s| is)? the |how(?:'s| is) the |tell me the |check the )?weather(?: like)?(?: (?:in|at|of|for) (.+?))?(?: (?:today|tomorrow|now))?$/.exec(t))) return tool('weather', { place: m[1] && !/^(?:today|tomorrow)$/.test(m[1]) ? keep(m[1]) : '' });
  if ((m = /^(?:(.+?)(?:র|ের|এর)? )?(?:আজকের |কালকের )?(?:আবহাওয়া|আবহাওয়া)(?: (?:কেমন|কী|কি|বল[^ ]*|দেখ[^ ]*))*$/.exec(t))) return tool('weather', { place: m[1] && !/^(?:আজ|আজক|আজকে|কাল|কালক|এখানকা|এখানক)$/.test(m[1]) ? keep(m[1]) : '' });
  if ((m = /^(?:search|find|look up)(?: for)? (.+?) (?:on|in) (youtube|google|facebook|maps|play store)$/.exec(t))) return tool('open_website', { site: m[2], query: keep(m[1]) });
  if ((m = /^(?:search|look up)(?: (?:on|in))? (youtube|google|facebook)(?: for)? (.+)$/.exec(t)) || (m = /^google (?:for )?()(.+)$/.exec(t)) || (m = /^(youtube|google|facebook)(?:ে|তে|এ)? (.+?) (?:সার্চ|খোঁজ|খুঁজ)[^ ]*(?: ?(?:কর|দা|দে)[^ ]*)*$/.exec(t))) return tool('open_website', { site: m[1] || 'google', query: keep(m[2]) });
  if ((m = /^(?:open|show|go to|turn on|turn off|switch on|switch off)(?: the| my)? (wi-?fi|bluetooth|mobile data|data|internet|location|gps|airplane mode|flight mode|battery|display|storage)(?: settings)?$/.exec(t)) || (m = /^(ওয়াইফাই|ওয়াইফাই|ব্লুটুথ|ডাটা|ইন্টারনেট|লোকেশন|ফ্লাইট মোড)(?:টা)? (?:অন|চালু|অফ|বন্ধ|ওপেন|খোল)[^ ]*(?: ?(?:কর|দা|দে)[^ ]*)*$/.exec(t))) return tool('open_settings', { page: /wi|ওয়াই|ওয়াই/.test(m[1]) ? 'wifi' : /blue|ব্লু/.test(m[1]) ? 'bluetooth' : /data|internet|ডাটা|ইন্টা/.test(m[1]) ? 'internet' : /loc|gps|লোক/.test(m[1]) ? 'location' : /air|flight|ফ্লা/.test(m[1]) ? 'airplane' : m[1] });
  if (/^(?:how much |what(?:'s| is) (?:the |my )?)?(?:battery|charge)(?: (?:do i have|is left|level|left|percentage))*$|^(?:ব্যাটারি|চার্জ) (?:কত|কতটুকু)[^ ]*(?: আছে)?$/.test(t)) return tool('phone_status');
  // open one or two apps
  if ((m = /^(?:open|launch|start|run)(?: up)?(?: the| my)? (.+)$/.exec(t)) || (m = /^(.+?)(?: ?টা| ?টি| অ্যাপ| অ্যাপটা| app)* ?(?:ওপেন|খোল|খুল|চালু|open)[^ ]*(?: ?(?:কর|দা|দি|দে)[^ ]*)*$/.exec(t))) {
    let r = m[1], q = /^(.+?) (?:and|then|এবং|আর)(?: then)? (?:search|find|look up)(?: for)? (.+)$/.exec(r) || /^(youtube|google|facebook|chrome|play store)(?:ে|এ)? (?:এবং |আর )?(.+?) সার্চ/.exec(r); if (q) return /chrome|browser/.test(q[1]) ? tool('open_website', { site: 'google', query: keep(q[2]) }) : /^(?:youtube|google|facebook|maps|play store)$/.test(q[1]) ? tool('open_website', { site: q[1], query: keep(q[2]) }) : null;
    const p = r.split(/ (?:and|এবং|আর|then) |, ?/).map(x => clean(x.replace(/^(?:open|the|my) /, '').replace(/ (?:app|application|অ্যাপ)$/, ''))).filter(Boolean); if (!p.length || p.length > 2 || p.some(x => x.split(' ').length > 4 || /\b(?:play|send|message|write|call|search|set|make|tell|file|folder|door)\b|মেসেজ|লেখ|সার্চ|কল/.test(x))) return null; return p.map(x => ({ tool: 'open_app', args: { name: keep(x) } })); }
  return null;
}
/* ---------- finding an app or a person by an everyday name ---------- */
export const far = (a, b) => { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; } return p[b.length]; };
const plain = s => s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
const ALIAS = { browser: ['chrome', 'samsung internet', 'firefox', 'brave', 'opera', 'edge'], phone: ['phone', 'dialer', 'contacts'], gallery: ['gallery', 'photos', 'google photos'], photos: ['photos', 'gallery'], messages: ['messages', 'messaging', 'sms'], sms: ['messages', 'messaging'], music: ['yt music', 'youtube music', 'spotify', 'music'], mail: ['gmail', 'outlook', 'email'], email: ['gmail', 'outlook', 'email'], files: ['files', 'my files', 'file manager', 'files by google'], maps: ['maps', 'google maps'], twitter: ['x', 'twitter'], 'play store': ['google play store', 'play store'], notes: ['keep notes', 'google keep', 'samsung notes', 'notes'], clock: ['clock'] };
export function findApp(name, list) {
  let q = plain(name); for (const [r, w] of BN) q = q.replace(r, w); if (!q) return null; const L = list.map(a => ({ a, n: plain(a.name) })), by = f => L.filter(f).sort((x, y) => x.n.length - y.n.length)[0]?.a;
  for (const w of [q, ...(ALIAS[q] || [])]) { const x = by(x => x.n === w); if (x) return x; } const w = q.split(' '); const x = by(x => w.every(k => x.n.split(' ').some(z => z === k))) || (q.length > 2 && by(x => x.n.startsWith(q) || x.n.replace(/ /g, '') === q.replace(/ /g, ''))) || (q.length > 3 && by(x => x.n.includes(q))); if (x) return x;
  const c = L.map(x => [far(q, x.n) / Math.max(q.length, x.n.length), x.a]).sort((a, b) => a[0] - b[0])[0]; return c && c[0] <= .26 && q.length > 3 ? c[1] : null;
}
export function rankPeople(name, L) { const q = plain(name); return L.map(p => { const n = plain(p.name); return { ...p, exact: n === q, s: n === q ? 0 : n.split(' ').includes(q) ? 1 : n.startsWith(q) ? 2 : 3 }; }).sort((a, b) => a.s - b.s); }

/* Small talk that needs no thinking: she answers at once, also without the brain. */
const one = l => l[Math.floor(Math.random() * l.length)];
const JOKES = ['Why did the phone wear glasses? It lost its contacts.', 'I told my computer I needed a break. It said: no problem, I will go to sleep.', 'Why was the maths book sad? It had too many problems.', 'What do you call a sleeping bull? A bulldozer.', 'Why did the student eat his homework? The teacher said it was a piece of cake.'];
const JOKES_BN = ['শিক্ষক: বলো তো, সবচেয়ে অলস প্রাণী কোনটা? ছাত্র: স্যার, ঘুমাচ্ছি, পরে বলি।', 'ডাক্তার: ঘুমের আগে মোবাইল দেখবেন না। রোগী: তাহলে কি মোবাইল দেখার আগে ঘুমাব?', 'মা: পড়তে বসেছিস? ছেলে: হ্যাঁ মা, বসেছি। পড়া শুরু হয়নি এখনো।', 'বন্ধু ১: তোর ফোনে চার্জ কত? বন্ধু ২: আমার চেয়ে বেশি।'];
const TALKS = [
  [/^(?:hi|hello|hey|hay|heya|yo|hi there|hello there|salam|assalamu ?alaikum|as-?salamu ?alaikum)$/, n => /salam/.test(n.t) ? 'Wa alaikum assalam' + n.n + '. What can I do for you?' : one(['Hey' + n.n + '! What shall we do?', 'Hi' + n.n + '. I am listening.', 'Hello' + n.n + '!'])],
  [/^(?:how are you|how are you doing|how r u|how are u|what'?s up|whats up|sup|how is it going|how's it going)(?: today| now)?$/, () => one(["I'm good, thanks. How about you?", 'All good here. How is your day going?', "I'm fine. What are you up to?"])],
  [/^(?:thanks|thank you|thank u|thx|thanks a lot|thank you so much|thank you very much)$/, () => one(['Any time.', "You're welcome!", 'Happy to help.'])],
  [/^(?:good morning)$/, n => 'Good morning' + n.n + '!'], [/^(?:good night|gn)$/, n => 'Good night' + n.n + '. Sleep well.'],
  [/^(?:who are you|what is your name|what'?s your name|who r u)$/, () => "I'm Heer, your own assistant. I live in this phone."], [/^(?:who (?:made|created|built) you|who is your (?:creator|boss|maker))$/, () => 'Amir made me.'],
  [/^(?:i love you|love you)$/, () => one(['That is sweet. I like working with you too.', 'Aww, thank you!'])], [/^(?:ok|okay|nice|great|good|cool|wow|very good|good job|well done)$/, () => one(['Good.', 'Nice. What next?', 'Glad to hear it.'])],
  [/^(?:tell me (?:a|another|one more) joke|a joke|another joke|joke|make me laugh)$/, () => one(JOKES)],
  [/^(?:can you hear me|are you there|heer|hey heer|hi heer|hello heer)$/, n => 'Yes boss?'],
  [/^(?:why (?:are|r) (?:you )*(?:so |too |very )*slow|you are (?:so |too |very )*slow|be faster)$/, () => 'My brain runs inside your phone, not on a big computer, so long answers take a moment. Orders like "call", "play" or "set an alarm" I do at once.'],
  [/^(?:what can you do|help|what can i (?:ask|say))$/, () => 'I can open apps, call people, write messages, play music, set alarms, timers and reminders, turn on the torch, change the volume, show the way, tell the weather and search the web. Just say it in your own words.'],
  [/^(?:হাই|হ্যালো|হেই|হে|এই|ওই|সালাম|আসসালামু আলাইকুম|আসসালামুয়ালাইকুম|আসসালামু ওয়ালাইকুম)$/, n => /সালাম/.test(n.t) ? 'ওয়ালাইকুম আসসালাম' + n.n + '। কী করব বলো।' : one(['হ্যাঁ' + n.n + ', বলো।', 'হাই' + n.n + '! কী খবর?'])],
  [/^(?:কেমন আছ(?:ো|িস|েন)?|তুমি কেমন আছো?|কেমন আছো তুমি|কী খবর|কি খবর|কী অবস্থা|কি অবস্থা|কেমন চলছে)$/, () => one(['ভালো আছি। তুমি কেমন আছো?', 'এই তো, ভালোই। তোমার দিন কেমন যাচ্ছে?'])],
  [/^(?:ধন্যবাদ|থ্যাংক ইউ|থ্যাংকস|অনেক ধন্যবাদ)$/, () => one(['আরে, এ তো আমার কাজ।', 'যখন লাগবে ডেকো।'])], [/^(?:শুভ সকাল|গুড মর্নিং)$/, n => 'শুভ সকাল' + n.n + '!'], [/^(?:শুভ রাত্রি|গুড নাইট)$/, n => 'শুভ রাত্রি' + n.n + '। ভালো করে ঘুমাও।'],
  [/^(?:তুমি কে|তোমার নাম কী|তোমার নাম কি|নাম কী তোমার)$/, () => 'আমি হীর, তোমার নিজের সহকারী। এই ফোনেই থাকি।'], [/^(?:তোমাকে কে (?:বানিয়েছে|বানিয়েছে|তৈরি করেছে|বানাইছে))$/, () => 'আমির আমাকে বানিয়েছে।'],
  [/^(?:ঠিক আছে|আচ্ছা|ওকে|ভালো|খুব ভালো|সুন্দর|দারুণ|বাহ)$/, () => one(['আচ্ছা। আর কিছু?', 'বেশ।'])], [/^(?:(?:একটা |আরেকটা )?(?:জোকস?|কৌতুক)(?: বলো| শোনাও)?)$/, () => one(JOKES_BN)],
  [/^(?:হীর|হির|শুনছো|শুনতে পাচ্ছো|আছো)$/, () => 'জি বস?'], [/^(?:তুমি )?(?:এত |এতো )?(?:স্লো|ধীর)(?: কেন)?$/, () => 'আমার ব্রেইন তোমার ফোনের ভেতরেই চলে, তাই লম্বা উত্তরে একটু সময় লাগে। কল, গান, অ্যালার্ম এসব সাথে সাথে করি।'],
  [/^(?:তুমি )?(?:কী কী|কি কি|কী|কি) (?:করতে পারো?|পারো)$/, () => 'অ্যাপ খোলা, কল, মেসেজ লেখা, গান, অ্যালার্ম, টাইমার, মনে করিয়ে দেওয়া, টর্চ, ভলিউম, রাস্তা দেখানো, আবহাওয়া আর ইন্টারনেটে খোঁজা। নিজের মতো করে বললেই হবে।'],
];
export function chat(raw, name = '') { const t = clean(raw.normalize('NFC').toLowerCase().replace(/[“”"!?,।]/g, ' ').replace(/’/g, "'")).replace(/^(?:hey |hay |hi )?heer (?=\S)/, '').replace(/^(?:হেই |হে )?হীর (?=\S)/, '').replace(/(?<=\S) (?:heer|হীর)$/, ''); if (t.length > 60) return null; for (const [r, f] of TALKS) if (r.test(t)) return f({ t, n: name ? ' ' + name : '' }); return null; }
