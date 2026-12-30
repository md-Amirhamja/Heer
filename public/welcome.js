/* The first start: Heer asks four things, in English or Bangla. The answers stay on this computer. "About me" opens it again. */
const OB = {
  en: { hi: "Hi, I'm Heer.", hiT: "I'm your own assistant, and I live on this computer. Before we start, I have 4 short questions, so I can help you better. You can skip the first three.", keep: 'Your answers stay on this computer. If you turn on an online brain later, they go to that company with your messages.',
    start: 'Start', back: 'Back', next: 'Next', skip: 'Skip', later: 'Not now', done: 'Finish', of: (a, b) => `${a} of ${b}`,
    gender: 'What is your gender?', g: { female: 'Female', male: 'Male', other: 'Other', '': 'I would rather not say' },
    religion: 'What is your religion?', religionT: 'I use this to respect your beliefs. Prayer times are shown only if you are Muslim.', r: { islam: 'Islam', hinduism: 'Hinduism', christianity: 'Christianity', buddhism: 'Buddhism', other: 'Other', none: 'No religion', '': 'I would rather not say' },
    city: 'Your city, for prayer times and weather', cityW: 'Your city, for the weather', find: 'Set city', now: 'Now set to', looking: 'Looking...',
    age: 'How old are you?', ageT: 'I use this to explain things in a way that fits you.', ageBad: 'Please write your age as a number from 4 to 120.',
    access: 'What may I do on this computer?', full: 'Full access', fullT: 'I open apps, type what you tell me, and save, change and move your files without asking each time.', ask: 'Ask me each time', askT: 'I show you every change to a file first, and you say yes or no.',
    safe: 'Even with full access I ask before I delete something, run a command, start an installer or open a link I do not know. Private folders stay closed. You can change this at any time with "About me".', young: 'Full access is not available under 13. I will ask before every change.',
    allow: 'Let me hear you and remind you', mic: 'Microphone', note: 'Notifications', control: 'Type in other apps', files: 'All folders on this Mac (optional)', give: 'Allow', ok: 'Allowed', no: 'Not allowed yet. Open your computer settings, allow it for Heer, and come back.', none: 'No microphone is connected. You can connect one later.', opened: 'In the window that opened, switch Heer on.',
    end: "Thank you! That's all I need.", endT: 'You can say "Hey Heer" or just type. What shall we do first?' },
  bn: { hi: 'হাই, আমি হীর।', hiT: 'আমি তোমার নিজের সহকারী, এই কম্পিউটারেই থাকি। শুরু করার আগে ৪টা ছোট প্রশ্ন করি, তাহলে তোমাকে ভালোভাবে সাহায্য করতে পারব। চাইলে প্রথম তিনটা বাদ দিতে পারো।', keep: 'তোমার উত্তর এই কম্পিউটারেই থাকবে। পরে অনলাইন ব্রেইন চালু করলে, মেসেজের সাথে এগুলোও সেই কোম্পানির কাছে যাবে।',
    start: 'শুরু করি', back: 'পেছনে', next: 'পরেরটা', skip: 'বাদ দাও', later: 'এখন না', done: 'শেষ', of: (a, b) => `${b}টির মধ্যে ${a}`.replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]),
    gender: 'তোমার লিঙ্গ কী?', g: { female: 'নারী', male: 'পুরুষ', other: 'অন্যান্য', '': 'বলতে চাই না' },
    religion: 'তোমার ধর্ম কী?', religionT: 'তোমার বিশ্বাসকে সম্মান করতে এটা জানতে চাই। নামাজের সময় শুধু মুসলিম হলে দেখানো হবে।', r: { islam: 'ইসলাম', hinduism: 'হিন্দু', christianity: 'খ্রিস্টান', buddhism: 'বৌদ্ধ', other: 'অন্যান্য', none: 'কোনো ধর্ম নেই', '': 'বলতে চাই না' },
    city: 'তোমার শহর, নামাজের সময় আর আবহাওয়ার জন্য', cityW: 'তোমার শহর, আবহাওয়ার জন্য', find: 'শহর ঠিক করো', now: 'এখন আছে', looking: 'খুঁজছি...',
    age: 'তোমার বয়স কত?', ageT: 'তোমার বয়স বুঝে সহজভাবে কথা বলার জন্য জানতে চাই।', ageBad: '৪ থেকে ১২০ এর মধ্যে বয়সটা সংখ্যায় লেখো।',
    access: 'এই কম্পিউটারে আমি কী কী করতে পারব?', full: 'সব কাজের অনুমতি', fullT: 'আমি অ্যাপ খুলব, তুমি যা বলবে তা লিখব, আর প্রতিবার না জিজ্ঞেস করেই ফাইল সেভ, পরিবর্তন ও সরাতে পারব।', ask: 'প্রতিবার আমাকে জিজ্ঞেস করো', askT: 'ফাইলে কিছু বদলানোর আগে আমি দেখাব, তুমি হ্যাঁ বা না বলবে।',
    safe: 'সব কাজের অনুমতি দিলেও কিছু মুছে ফেলা, কমান্ড চালানো, ইনস্টলার চালু করা বা অচেনা লিংক খোলার আগে আমি জিজ্ঞেস করব। গোপন ফোল্ডারে আমি ঢুকি না। "About me" থেকে যেকোনো সময় এটা বদলাতে পারবে।', young: '১৩ বছরের কম বয়সে সব কাজের অনুমতি দেওয়া যায় না। প্রতিটা পরিবর্তনের আগে আমি জিজ্ঞেস করব।',
    allow: 'তোমার কথা শুনতে আর মনে করিয়ে দিতে অনুমতি দাও', mic: 'মাইক্রোফোন', note: 'নোটিফিকেশন', control: 'অন্য অ্যাপে লেখা', files: 'এই ম্যাকের সব ফোল্ডার (ইচ্ছা হলে)', give: 'অনুমতি দাও', ok: 'অনুমতি আছে', no: 'এখনো অনুমতি নেই। কম্পিউটারের সেটিংসে গিয়ে Heer-কে অনুমতি দাও, তারপর ফিরে এসো।', none: 'কোনো মাইক্রোফোন যুক্ত নেই। পরে যুক্ত করলেও হবে।', opened: 'যে উইন্ডো খুলেছে, সেখানে Heer চালু করে দাও।',
    end: 'ধন্যবাদ! আর কিছু জানার নেই।', endT: '"হেই হীর" বলে ডাকতে পারো, অথবা লিখতে পারো। আগে কী করব?' },
};
let obL = store('obLang', /^bn/i.test(navigator.language) ? 'bn' : 'en'), obI = 0, obD = {}, obP = {}, obDone = null, obPerm = {}, obMsg = '';
const obNum = v => String(v).replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d)).trim();
const obYoung = () => obD.age && obD.age < 13;
const obPick = (k, set) => `<div class="pick" role="group" aria-labelledby="obt">${Object.entries(set).map(([v, t]) => `<button data-ok="${k}" data-ov="${v}" aria-pressed="${obD[k] === v}">${t}</button>`).join('')}</div>`;
function obDraw(say) {
  const t = OB[obL], at = [null, 'gender', 'religion', 'age', 'access'][obI]; let h = '', title = at ? t[at] : t.hi;
  if (!at) h = `<p>${t.hiT}</p><p class="note">${t.keep}</p>`;
  if (at === 'gender') h = obPick('gender', t.g);
  if (at === 'religion') h = `<p class="note">${t.religionT}</p>` + obPick('religion', t.r) + `<label class="fld"><span>${obD.religion === 'islam' ? t.city : t.cityW}</span><span class="gap"><input id="obc" autocomplete="off" placeholder="Dhaka"><button id="obf">${t.find}</button></span></label><p class="note" id="obm" role="status">${esc(obMsg || `${t.now}: ${obP.place}`)}</p>`;
  if (at === 'age') h = `<p class="note">${t.ageT}</p><input id="oba" inputmode="numeric" autocomplete="off" maxlength="3" aria-labelledby="obt" value="${obD.age || ''}"><p class="note" id="obm" role="status"></p>`;
  if (at === 'access') {
    const y = obYoung(); if (y) obD.access = 'ask'; const row = (k, n) => `<div class="row"><span>${n}</span>${obPerm[k] ? `<span class="done">${t.ok}</span>` : `<button data-perm="${k}">${t.give}</button>`}</div>`;
    h = `<div class="pick two" role="group" aria-labelledby="obt"><button data-ok="access" data-ov="full" aria-pressed="${obD.access === 'full'}"${y ? ' disabled' : ''}><b>${t.full}</b><small>${t.fullT}</small></button><button data-ok="access" data-ov="ask" aria-pressed="${obD.access === 'ask'}"><b>${t.ask}</b><small>${t.askT}</small></button></div><p class="note">${y ? t.young : t.safe}</p><h4>${t.allow}</h4><div>${row('mic', t.mic)}${row('note', t.note)}${window.heer && heer.system === 'darwin' ? row('control', t.control) + row('files', t.files) : ''}</div><p class="note" id="obm" role="status"></p>`;
  }
  $('obt').textContent = title; $('obt').lang = $('obb').lang = obL; $('obb').innerHTML = h; $('obn').textContent = at ? t.of(obI, 4) : ''; $('obl').textContent = obL === 'bn' ? 'English' : 'বাংলা';
  $('obs').textContent = at ? t.skip : t.later; $('obs').hidden = at === 'access'; $('obk').textContent = t.back; $('obk').hidden = !at; $('obg').textContent = !at ? t.start : at === 'access' ? t.done : t.next;
  if (at === 'age') { $('oba').focus(); $('oba').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); obNext(); } }; }
  if ($('obc')) { $('obf').onclick = obCity; $('obc').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); obCity(); } }; }
  if (say) { player.clear(); lang = obL; speak(at ? title : t.hi + ' ' + t.hiT); }
}
async function obCity() {
  const v = $('obc').value.trim(); if (!v) return; $('obm').textContent = OB[obL].looking;
  const r = await api('place', { place: v }).catch(() => ({ error: 'No answer.' })); if (r.error) { if ($('obm')) $('obm').textContent = r.error; return; }
  obP.place = r.place; obMsg = ''; S = { ...S, ...await api('today') }; render(); obDraw();
}
async function obAllow(k) {
  const t = OB[obL], say = m => { if ($('obm')) $('obm').textContent = m; };
  if (k === 'mic') { try { if (window.heer && heer.allow) await heer.allow('mic'); const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach(x => x.stop()); obPerm.mic = true; obDraw(); } catch (e) { say(noMic(e) ? t.none : t.no); if (!noMic(e) && window.heer && heer.allow) heer.allow('mic-settings'); } }
  if (k === 'note') { const r = 'Notification' in window ? await Notification.requestPermission() : 'denied'; if (r === 'granted') { obPerm.note = true; obDraw(); } else say(t.no); }
  if (k === 'control') { if (await heer.allow('control')) { obPerm.control = true; obDraw(); } else { say(t.opened); const w = setInterval(async () => { if ($('ob').style.display !== 'flex') return clearInterval(w); if (await heer.allow('control?')) { clearInterval(w); obPerm.control = true; if (obI === 4) obDraw(); } }, 1500); } }
  if (k === 'files') { await heer.allow('files'); say(t.opened); }
}
async function obNext() {
  if (obI === 3) { const v = obNum($('oba').value), n = +v; if (v && !(Number.isInteger(n) && n >= 4 && n <= 120)) { $('obm').textContent = OB[obL].ageBad; $('oba').focus(); return; } obD.age = v ? n : null; }
  if (obI < 4) { obI++; return obDraw(true); }
  await obSave(true);
}
async function obSave() {
  const r = await api('profile', { ...obD, onboarded: true }); if (r.error) { if ($('obm')) $('obm').textContent = r.error; return; }
  lang = obL; keep('lang', lang); S = { ...S, ...await api('today') }; render(); openBox('ob', false); const t = OB[obL]; add(t.end + ' ' + t.endT, 'a'); player.clear(); speak(t.end + ' ' + t.endT); if (obDone) { const f = obDone; obDone = null; f(); }
}
async function welcome(after) {
  obP = await api('profile'); obD = { gender: obP.gender, religion: obP.religion, age: obP.age, access: obP.access }; obI = 0; obMsg = ''; obDone = after || null;
  obPerm = { note: 'Notification' in window && Notification.permission === 'granted' }; try { obPerm.mic = (await navigator.permissions.query({ name: 'microphone' })).state === 'granted' && (await navigator.mediaDevices.enumerateDevices()).some(d => d.kind === 'audioinput' && d.label); } catch {}
  if (window.heer && heer.allow) obPerm.control = heer.system === 'darwin' && await heer.allow('control?');
  openBox('ob', true); obDraw(true); $('obg').focus();
}
$('ob').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ok) { obD[b.dataset.ok] = b.dataset.ov; obDraw(); $('obb').querySelector(`[data-ok="${b.dataset.ok}"][data-ov="${b.dataset.ov}"]`).focus(); }
  if (b.dataset.perm) obAllow(b.dataset.perm);
});
$('obg').onclick = obNext; $('obk').onclick = () => { obI--; obDraw(true); };
$('obs').onclick = () => { if (!obI) { player.clear(); openBox('ob', false); if (obDone) { const f = obDone; obDone = null; f(); } return; } const k = ['', 'gender', 'religion', 'age'][obI]; obD[k] = k === 'age' ? null : ''; if (k === 'age') $('oba').value = ''; obNext(); };
$('obl').onclick = () => { obL = obL === 'bn' ? 'en' : 'bn'; keep('obLang', obL); obDraw(true); };
$('am').onclick = () => welcome();
