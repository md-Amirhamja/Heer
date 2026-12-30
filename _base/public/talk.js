/* Talking with her like a person: she hears you while she speaks, and stops when you cut in.
   Your speech becomes text on this computer. */
'use strict';
const store = (k, d) => { try { return localStorage[k] ?? d; } catch { return d; } }, keep = (k, v) => { try { localStorage[k] = v; } catch {} };
const isBnText = t => /[\u0980-\u09FF]/.test(t);
let langMode = store('langMode', 'auto'), lang = store('lang', 'en');                 // auto, bn or en; and the one spoken last
let voiceOn = store('voiceOn', window.heer ? '1' : '') === '1', VOICES = [];
let wake = store('wake') === '1', coOn = false, auto = false, cst = 'idle', micLevel = 0;
const pickVoice = l => store(l === 'bn' ? 'voiceBn' : 'voiceEn', '') || undefined;
const any = a => a[Math.floor(Math.random() * a.length)];
const SAY = {
  ack: { en: ['Yes, boss?', "Hey boss, I'm here.", 'Yes, boss?'], bn: ['জি বস, বলো।', 'হ্যাঁ বস, বলো।', 'জি বস?'] },
  hmm: { en: ['Hmm...', 'Okay...', 'Right...'], bn: ['হুম...', 'আচ্ছা...', 'উমম...'] },
  work: { en: ['One sec, let me check.', 'Okay, let me look.', 'Give me a second.'], bn: ['এক সেকেন্ড, দেখছি।', 'দাঁড়াও, দেখে বলছি।', 'আচ্ছা, একটু দেখি।'] },
  stop: { en: ['Okay, go ahead.', "Sure, I'm listening."], bn: ['আচ্ছা, বলো।', 'ঠিক আছে, বলো।'] },
  bye: { en: ['Okay, boss.', 'Alright, talk soon.'], bn: ['ঠিক আছে, বস।', 'আচ্ছা, পরে কথা হবে।'] },
  ok: { en: ['I need your okay on the screen.'], bn: ['স্ক্রিনে একটু হ্যাঁ বলে দাও।'] },
  fail: { en: ["Sorry, I lost that. Say it again?"], bn: ['ইশ, ধরতে পারিনি। আরেকবার বলো?'] },
};

/* ---------------- her voice ---------------- */
const ready = new Map(); // short phrases, kept so they play at once
const ctxOut = (() => { let c, g, an; return () => { if (!c) { c = new AudioContext(); g = c.createGain(); an = c.createAnalyser(); an.fftSize = 512; g.connect(an); an.connect(c.destination); } if (c.state === 'suspended') c.resume(); return { c, g, an }; }; })();
async function sound(text, voice) {
  const r = await fetch('/api/speak', { method: 'POST', headers: { 'content-type': 'application/json', 'x-token': T }, body: JSON.stringify({ text, voice: voice || pickVoice(isBnText(text) ? 'bn' : 'en') }) });
  if (r.status !== 200) return null;
  return ctxOut().c.decodeAudioData(await r.arrayBuffer());
}
const phrase = t => { if (!ready.has(t)) ready.set(t, sound(t).catch(() => { ready.delete(t); return null; })); return ready.get(t); };
/* Prepares the short phrases one at a time, and never in the way of a real answer. */
let warming = false;
async function warm(l) { if (warming) return; warming = true; try { for (const k of ['ack', 'work', 'hmm', 'stop']) for (const t of SAY[k][l]) { while (busy || player.busy) await new Promise(r => setTimeout(r, 400)); await phrase(t); } } finally { warming = false; } }
const player = {
  q: [], cur: null, src: null, running: false, paused: false, gen: 0, said: [], onIdle: null, onLine: null,
  add(text, quick) { text = text.trim(); if (!text) return; this.q.push({ text, quick, buf: quick ? phrase(text) : sound(text).catch(() => null) }); this.run(); },
  async run() {
    if (this.running) return; this.running = true; const g = this.gen;
    while (this.q.length && g === this.gen) {
      const it = this.cur = this.q.shift(); it.at = 0; const b = await it.buf; if (g !== this.gen) return;
      if (b) { it.dur = b.duration; while (it.at < b.duration - .02 && g === this.gen) { if (this.paused) { await new Promise(r => { this.wakeUp = r; }); continue; } this.onLine?.(it); await this.piece(b, it); } }
      if (g !== this.gen) return; if (!it.quick) this.said.push(it.text); this.cur = null;
    }
    this.running = false; this.onIdle?.();
  },
  piece(b, it) {
    return new Promise(done => { const { c, g } = ctxOut(), s = c.createBufferSource(); s.buffer = b; g.gain.cancelScheduledValues(0); g.gain.value = 1; s.connect(g); const t0 = c.currentTime, from = it.at; this.src = s; this.live = true;
      s.onended = () => { this.live = false; it.at = this.paused ? Math.max(0, from + (c.currentTime - t0) - .35) : from + (c.currentTime - t0) + .05; this.src = null; done(); }; s.start(0, from); });
  },
  /* People do not stop dead. She fades out in a tenth of a second. */
  hush() { const { c, g } = ctxOut(); g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, .03); const s = this.src; setTimeout(() => { try { s && s.stop(); } catch {} }, 110); },
  pause() { if (this.paused) return; this.paused = true; if (this.src) this.hush(); },
  resume() { if (!this.paused) return; this.paused = false; this.wakeUp?.(); },
  heard() { const it = this.cur; let part = ''; if (it && !it.quick && it.dur) { const w = it.text.split(' '); part = w.slice(0, Math.round(w.length * Math.min(1, it.at / it.dur))).join(' '); } return [...this.said, part].join(' ').trim(); },
  clear() { this.gen++; if (this.src) this.hush(); this.q = []; this.cur = null; this.running = false; this.paused = false; this.wakeUp?.(); this.said = []; },
  get busy() { return this.running || this.q.length > 0; },
  level() { if (!this.live) return 0; const { an } = ctxOut(), d = new Uint8Array(an.fftSize); an.getByteTimeDomainData(d); let s = 0; for (const v of d) s += (v - 128) ** 2; return Math.min(1, Math.sqrt(s / d.length) / 28); },
};
/* Cut a reply into breaths: a quick first one, then longer ones, so it does not sound read out. */
function breaths(onPiece) {
  let p = '', first = true;
  const at = () => { const m = (first ? /^[\s\S]{8,}?(?:[.!?।](?=\s)|\n)|^[\s\S]{45,}?[,;](?=\s)/ : /^[\s\S]{35,}?(?:[.!?।](?=\s)|\n)|^[\s\S]{110,}?[,;](?=\s)/).exec(p); return m ? m[0].length : 0; };
  return { push(t) { p += t; let n; while ((n = at())) { onPiece(p.slice(0, n)); p = p.slice(n); first = false; } }, end() { if (p.trim()) onPiece(p); p = ''; }, reset() { p = ''; first = true; } };
}
let announcing = 0; // she speaks outside a conversation (a reminder, a typed question)
function speak(t) { if (!voiceOn) return; if (!coOn) { announcing++; const was = cst; player.onIdle = () => { player.onIdle = null; player.said = []; setTimeout(() => { announcing = 0; }, 400); }; } const b = breaths(x => player.add(x)); b.push(tex(t.replace(/```[\s\S]*?```/g, ' ')).normalize('NFKC')); b.end(); }

/* ---------------- states and screen ---------------- */
const LABEL = { idle: '', listening: 'Listening', thinking: 'Thinking', speaking: 'Speaking. Just talk to cut in.', waiting: '' };
const setSt = s => { cst = s; $('cs').textContent = LABEL[s]; $('co').dataset.s = s; };
const showYou = t => { $('cy').textContent = t; }, showHer = t => { $('ct').textContent = t; };
player.onLine = it => { if (coOn) { if (!it.quick) showHer(it.text); if (cst !== 'speaking' && !hearing) setSt('speaking'); } };
let micMsg = 0, peak = 0, everHeard = false, silent = 0;
const micSay = (t, bad) => { micMsg = Date.now(); $('mh').textContent = t; $('mh').className = bad ? 'bad' : ''; };
const callName = () => store('wakeName', '') || 'Heer';

/* ---------------- her name ---------------- */
const GREET = '(?:(?:hey|hay|hi|hello|ok|okay|oh|yo|a|excuse me|listen|হ্যালো|হেই|হে|হি|হাই|হায়|হায়|হ|এই|ওই|ও|ওকে|শোনো|হাই) )+', HEER = '(?:heer|here|hear|hir|hirr|heere|heir|hair|her|he|ear|hearing|hero|heera|hira|হীর|হির|হীরা|হিরা|হিয়ার|হিয়ার|হের|হেয়ার|হেয়ার|ইয়ার|ইয়ার|হি)', ONLY = '(?:heer|hir|heera|হীর|হির|হীরা|হিরা)';
const dist = (a, b) => { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] != b[j - 1])); p = c; } return p[b.length]; };
/* Returns null if she was not called, otherwise the words said after her name.
   "Heer" sounds like "here", so with a common word a greeting is needed: "Hey Heer". */
function called(t, name = store('wakeName', '')) {
  const n = ' ' + t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim() + ' ', w = name.toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]+/gu, '').trim();
  if (w && w !== 'heer') { const r = n.trim().replace(new RegExp('^' + GREET), '').split(' '), k = w.split(' ').length, h = r.slice(0, k).join(' '), ok = w.length > 6 ? 2 : w.length > 3 ? 1 : 0; return h && h[0] == w[0] && dist(h, w) <= ok ? r.slice(k).join(' ') : null; }
  let m = new RegExp('^ ' + GREET + HEER + ' (?:' + HEER + ' )?(.*)$').exec(n); if (m) return /^(is|are|was|has|said|says|will|and|did|does|s|we|comes|goes) /.test(m[1]) && !/ heer | hir | হীর /.test(n) ? null : m[1].trim();
  m = new RegExp('^ ' + ONLY + ' (.*)$').exec(n) || /^ (?:here|hear|her) ((?:open|close|what|what's|can|could|tell|search|play|write|set|how|who|when|where|why|show|find|read|make|create|stop|remind|do you|are you|will you|please|start|give|turn) .*)$/.exec(n); if (m) return m[1].trim();
  return new RegExp('^ (?:' + HEER + ' ){1,2}$').test(n) || (new RegExp(' ' + ONLY + ' $').test(n) && n.trim().split(' ').length < 8) ? '' : null;
}
/* Does the sentence stop in the middle? */
const HALF = /(?:\.\.\.|…|,|[-–])\s*$|(?:^|\s)(?:and|but|so|because|if|that|the|a|an|to|of|in|on|at|for|with|or|my|your|is|are|was|like|about|when|while|i|we|they|they're|i'm|it's|uh|um|then|as|which|who|than|from|by|this|some|any|আর|এবং|কিন্তু|যে|যদি|মানে|তারপর|কারণ|জন্য|একটা|একটি|এই|সেই|যেমন|অথবা|নাকি|যখন|আমি|আমার|তুমি|তোমার|উম|এ)[.,\s]*$/i;
const whole = w => new RegExp('^\\W*(?:(?:' + w + ')[,.!?।\\s]*)+(?:(?:heer|here|boss|বস|হীর)[.!?।\\s]*)?$', 'i');
const BYE = whole("ok(?:ay)?(?=[, ]+(?:thank|bye|good))|bye|bye bye|goodbye|good night|stop listening|that's all|that is all|thank you|thanks|go to sleep|ধন্যবাদ|বিদায়|বিদায়|আর কিছু না|আর লাগবে না|রাখি|শুভ রাত্রি");
const HOLD = whole("stop|wait|hold on|hang on|one second|pause|shut up|be quiet|quiet|no|no no|থামো|থাম|দাঁড়াও|দাঁড়াও|চুপ|চুপ করো|থাক|এক মিনিট|এক সেকেন্ড|না|না না|শোনো|আরে শোনো");
const NOD = whole("h+m+|m+h*m*|uh[ -]?huh|uh|um+|ah|oh|yeah|yes|yep|ya|ok|okay|right|i see|sure|cool|nice|wow|হুম+|হু|উম+|আচ্ছা|হ্যাঁ|হ্যা|হা|ও|ওহ|ওকে|ঠিক|ঠিক আছে|তাই|ও আচ্ছা|জি");
const words = t => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]+/gu, ' ').split(/\s+/).filter(Boolean);
/* Was that her own voice coming back through the speaker? */
const isEcho = (t, mine) => { const a = words(t), b = new Set(words(mine)); return a.length > 1 && a.filter(w => b.has(w)).length / a.length > .7; };

/* ---------------- listening ---------------- */
let hearing = false, turn = 0, cutAt = null, idleT = 0;
async function hear(chunks) {
  const n = chunks.reduce((s, c) => s + c.length, 0), f = new Float32Array(n); let o = 0; for (const c of chunks) { f.set(c, o); o += c.length; }
  const r = await fetch('/api/stt?lang=' + langMode, { method: 'POST', headers: { 'content-type': 'audio/wav', 'x-token': T }, body: wav(f) }), j = await r.json(); if (j.error) throw new Error(j.error);
  return j;
}
/* You started to talk. If she is speaking she goes quiet at once and listens. */
function youStart() { hearing = true; idleT = 0; clearTimeout(holdT); if (cst === 'speaking') { player.pause(); setSt('listening'); $('co').dataset.s = 'cut'; } }
let line = Promise.resolve();
function youStop(chunks, was) { hearing = false; line = line.then(() => understand(chunks, was)).catch(e => { console.error(e); micSay(e.message, true); if (coOn) { player.resume(); if (!player.busy && !busy) setSt('listening'); } }); }
async function understand(chunks, was) {
  if (was === 'waiting' && (coOn || !wake)) return;
  if (was === 'listening' && !player.paused && !busy) setSt('thinking');
  let h; try { h = await hear(chunks); } catch (e) { if (/not installed/i.test(e.message)) { setWake(false); add(e.message, 'a'); } throw e; }
  const t = h.text, back = () => { if (player.paused) { player.resume(); setSt('speaking'); } else if (!busy && !player.busy) setSt('listening'); };
  if (was === 'waiting') {
    let rest = called(t); if (rest === null) { const o = [h.en, h.bn].filter(x => x && x !== t).map(x => called(x)).find(x => x !== null); if (o !== undefined && o.split(' ').length < 2) rest = o; } micSay(t ? 'I heard: "' + t + '"' + (rest === null ? ' (not my name)' : '') : 'I heard a sound, but no words.');
    if (rest === null || coOn) return;
    lang = langMode === 'auto' ? (rest ? h.lang : lang) : langMode; keep('lang', lang); show(true);
    if (busy) { player.add(any(SAY.work[lang])); return; }
    if (rest && Music.on && rest.split(' ').length === 1) return reply(rest);
    if (rest.split(' ').length > 1) return reply(called(t.replace(/^[^,.!?।]*[,.!?।]\s*/, '')) === null && /^[^,.!?।]{1,14}[,.!?।]/.test(t) ? t.replace(/^[^,.!?।]*[,.!?।]\s*/, '') : rest);
    return ack();
  }
  if (!coOn) return;
  if (!t || (was === 'speaking' && (NOD.test(t) || isEcho(t, player.heard() + ' ' + (player.cur?.text || ''))))) return back();  // "hmm", "yeah": keep going
  if (was === 'thinking' && NOD.test(t)) return;
  if (langMode === 'auto') { if (words(t).length > 1 || h.lang === 'bn') lang = h.lang; } else lang = langMode; keep('lang', lang);
  showYou(t); micSay('I heard: "' + t + '"');
  if (auto && BYE.test(t) && !busy) { halt(); player.add(any(SAY.bye[lang]), true); setSt('speaking'); player.onIdle = () => { player.onIdle = null; sleepAgain(); }; return; }
  const c = called(t); if (c === '') { halt(); return ack(); }
  if (HOLD.test(t) && was !== 'listening') { halt(); player.add(any(SAY.stop[lang]), true); player.onIdle = listenNow; return; }
  const more = was === 'thinking' && !spoke, say = held ? held + ' ' + (c || t) : c || t; held = '';
  if (HALF.test(say) && !waited) { if (busy) halt(); held = say; waited = true; showYou(say); setSt('listening'); clearTimeout(holdT); holdT = setTimeout(() => { if (held && !hearing && coOn) { const x = held; held = ''; waited = false; halt(); reply(x, more); } }, 2300); return; }
  waited = false; clearTimeout(holdT); halt(); return reply(say, more);
}
let held = '', waited = false, holdT = 0, spoke = false;
const listenNow = () => { player.onIdle = null; idleT = 0; if (coOn && !hearing) setSt('listening'); };
function ack() { setSt('speaking'); player.add(any(SAY.ack[lang]), true); player.onIdle = listenNow; warm(lang); }
/* Stop her now, and remember how much of her answer you really heard. */
function halt() { turn++; if (player.busy || busy) { const h = player.heard(); if (h || player.busy) cutAt = h; } player.onIdle = null; player.clear(); if (ctl && busy) ctl.abort(); }
async function reply(text, more) {
  const my = ++turn; for (let i = 0; busy && i < 60; i++) await new Promise(r => setTimeout(r, 50)); if (my !== turn || !coOn) return;
  setSt('thinking'); showYou(text); showHer(''); player.clear(); idleT = 0;
  const interrupted = cutAt; cutAt = null; let begun = false, over = false; const l = lang; spoke = false;
  const small = setTimeout(() => { if (my === turn && !begun && !player.busy && Math.random() < .5) player.add(any(SAY.hmm[l]), true); }, 1500);
  const b = breaths(x => { begun = true; if (my === turn) { spoke = true; player.add(x); } });
  const finish = () => { if (my === turn && over && !player.busy) { if (Music.on && (Music.playing || Music.wait)) sleepAgain(); else listenNow(); } else if (my === turn && !over && !hearing) setSt('thinking'); };
  player.onIdle = finish;
  add(text, 'u'); const w = add('…', 'a');
  const full = await chat({ message: text, voice: true, lang: l, ...(interrupted != null && !more ? { interrupted } : {}), ...(more ? { more: true } : {}) }, w, d => b.push(d), {
    step: s => { if (my === turn && !begun && !/^(Thinking|Checking|Nothing on)/.test(s) && !player.busy) { begun = true; player.add(any(SAY.work[l]), true); } },
    reset: () => { b.reset(); if (my === turn) { player.clear(); player.onIdle = finish; } },
  });
  clearTimeout(small); if (my !== turn) return; b.end(); over = true;
  if (!full) player.add(any(SAY.fail[l]), true);
  if (!player.busy) finish();
}

/* ---------------- microphone and speech detector ---------------- */
let turnNet = null, judged = 0, patience = 0;
let mic = null, actx = null, starting = null, frames = [], pumping = false, net = null, noise = .01;
let pre = [], buf = [], on = 0, off = 0, talking = false, was = 'idle';
const clearBuf = () => { buf = []; pre = []; talking = false; on = off = 0; if (hearing) { hearing = false; } };
async function loadNet() {
  if (net !== null) return; net = false;
  try {
    await new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/vendor/ort.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
    ort.env.wasm.wasmPaths = '/vendor/'; ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error';
    const ses = await ort.InferenceSession.create('/vendor/vad.onnx'), sr = new ort.Tensor('int64', BigInt64Array.of(16000n)); let st = new ort.Tensor('float32', new Float32Array(256), [2, 1, 128]), tail = new Float32Array(64);
    net = async f => { const x = new Float32Array(576); x.set(tail); x.set(f, 64); tail = f.slice(-64); const r = await ses.run({ input: new ort.Tensor('float32', x, [1, 576]), state: st, sr }); st = r.stateN; return r.output.data[0]; };
    await net(new Float32Array(512));
    try { const t = await ort.InferenceSession.create('/vendor/turn.onnx'); turnNet = async c => { const n = c.reduce((s, x) => s + x.length, 0), f = new Float32Array(n); let o = 0; for (const x of c) { f.set(x, o); o += x.length; } return (await t.run({ input_features: new ort.Tensor('float32', turnFeatures(f), [1, 80, 800]) })).logits.data[0]; }; } catch { turnNet = null; }
  } catch (e) { console.warn('speech detector not available, using loudness', e); net = false; }
}
async function pump() {
  if (pumping) return; pumping = true;
  while (frames.length) { const f = frames.shift(); let s = 0; for (const v of f) s += v * v; const rms = Math.sqrt(s / f.length); micLevel = rms; peak = Math.max(peak, rms); if (rms > 1e-6) everHeard = true; else silent += .032;
    let p; if (net) p = await net(f); else { p = rms > Math.max(.004, noise * 2.5) ? 1 : 0; if (!p) noise = .97 * noise + .03 * rms; }
    frame(f, p, rms); if (frames.length > 300) frames.splice(0, 200); }
  pumping = false;
}
function frame(f, p, rms) {                                                             // one frame is 32 ms
  if (announcing || cst === 'idle') { if (talking || pre.length) clearBuf(); return; }
  const over = cst === 'speaking', need = over ? .75 : .5;
  if (!talking) {
    pre.push(f); if (pre.length > 24) pre.shift();
    on = p > need ? on + 1 : Math.max(0, on - 1);
    if (on >= (over ? 7 : 4)) { talking = true; was = cst; buf = pre; pre = []; off = 0; if (was !== 'waiting') youStart(); }                 // about a quarter second of real speech cuts her off
    else if (auto && cst === 'listening' && !busy && !player.busy && (idleT += .032) > 30) sleepAgain();
    return;
  }
  buf.push(f); off = p < .35 ? off + 1 : 0;
  /* A short pause: ask the model whether the sentence sounded finished. Finished: answer quickly. Not finished: give time to think. */
  if (off === 7 && was !== 'waiting' && turnNet) { const id = ++judged; patience = 34; turnNet(buf).then(x => { if (id === judged) patience = x > .9 ? 11 : x > .5 ? 26 : 52; }).catch(() => {}); } else if (!off) { judged++; patience = 0; }
  if (off >= (was === 'waiting' || !turnNet ? (buf.length < 45 ? 24 : 19) : patience || 34) || buf.length > 940) { const a = buf, w = was; talking = false; buf = []; on = 0; if (w === 'waiting') { if (a.length < 500) youStop(a, w); } else youStop(a, w); }
}
const WORKLET = 'class M extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(512);this.n=0}process(i){const c=i[0][0];if(c)for(const v of c){this.b[this.n++]=v;if(this.n==512){this.port.postMessage(this.b.slice());this.n=0}}return true}}registerProcessor("m",M)';
const BLOCKED = 'Microphone blocked. Allow it in System Settings > Privacy & Security > Microphone, then try again.';
const micErr = e => e.name == 'NotFoundError' || e.name == 'OverconstrainedError' ? 'No microphone is connected. A Mac mini has none built in: plug in a headset or USB microphone, or connect AirPods, then try again.' : BLOCKED;
function startMic() {
  return starting ??= (async () => {
    if (window.heer && heer.allow) await heer.allow('mic');
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(store('micId') && store('micId') != 'default' ? { deviceId: { ideal: store('micId') } } : {}) } });
    const track = mic.getAudioTracks()[0]; track.onended = () => { if (mic && mic.getAudioTracks()[0] === track) { stopMic(); reMic(1500); } }; // the headset was switched off or lost
    actx = new AudioContext({ sampleRate: 16000 }); await actx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' })));
    const node = new AudioWorkletNode(actx, 'm'); node.port.onmessage = e => { frames.push(e.data); pump(); }; actx.createMediaStreamSource(mic).connect(node);
    silent = 0; everHeard = false; noise = .01; frames = []; clearBuf(); micSay('Listening. Say "Hey ' + callName() + '".'); await micList(); loadNet();
  })().catch(e => { starting = null; throw e; });
}
function stopMic() { try { mic.getTracks().forEach(t => t.stop()); actx.close(); } catch {} mic = null; starting = null; $('mb').hidden = true; clearBuf(); }
async function micList() {
  const l = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind == 'audioinput' && d.deviceId != 'communications'), cur = store('micId', 'default');
  $('ms').innerHTML = l.map(d => `<option value="${esc(d.deviceId)}">${esc(d.label || 'Microphone')}</option>`).join(''); $('ms').value = l.some(d => d.deviceId == cur) ? cur : (l[0] || {}).deviceId || ''; $('mb').hidden = false;
}
$('ms').onchange = async () => { keep('micId', $('ms').value); stopMic(); try { await startMic(); } catch (e) { micSay(micErr(e), true); } };
navigator.mediaDevices && navigator.mediaDevices.addEventListener('devicechange', () => { if (mic) micList(); else reMic(1200); });
/* A headset that connects (again) is picked up by itself while she should be listening. */
let reTimer; const noMic = e => e.name == 'NotFoundError' || e.name == 'OverconstrainedError';
function reMic(ms) { clearTimeout(reTimer); reTimer = setTimeout(async () => { if (mic || starting || !(wake || coOn)) return; if (coOn) { try { await startMic(); showHer(''); if (cst === 'idle' || cst === 'waiting') setSt('listening'); } catch (e) { showHer(micErr(e)); } if (wake) showWake(); } else await setWake(true, true); }, ms); }
function showWake() { $('wk').textContent = 'Call by name: ' + (!wake ? 'off' : mic ? 'on' : 'waiting for microphone'); $('wk').className = wake && mic ? 'on' : ''; }
setInterval(() => {
  if (!mic) return; $('lv').firstChild.style.width = Math.min(100, Math.sqrt(peak) * 220) + '%'; peak *= .6;
  if (!everHeard && silent > 8) micSay('No sound from this microphone yet. Say something. If the green bar does not move, choose another microphone here, or allow it in System Settings > Privacy & Security > Microphone.', true);
  else if (Date.now() - micMsg > 15000 || $('mh').className == 'bad' && /^No sound/.test($('mh').textContent)) micSay('Listening. Say "Hey ' + callName() + '".');
}, 150);

/* ---------------- open, close, switches ---------------- */
function show(a) { auto = a; coOn = true; idleT = 0; cutAt = null; $('co').style.display = 'flex'; showYou(''); showHer(''); AV.start(); warm(lang); }
async function openTalk() { if (coOn) return; show(false); setSt('idle'); ctxOut(); try { await startMic(); } catch (e) { showHer(micErr(e)); return; } if (coOn) setSt('listening'); }
function sleepAgain() { halt(); cutAt = null; coOn = false; auto = false; AV.stop(); $('co').style.display = 'none'; clearBuf(); if (wake && mic) setSt('waiting'); else { stopMic(); setSt('idle'); } }
async function setWake(v, quiet) {
  wake = v; keep('wake', v ? '1' : '');
  if (v) { try { await startMic(); warm(lang); if (!coOn) setSt('waiting'); } catch (e) { if (noMic(e)) { setSt('idle'); if (!quiet) add('Your microphone is not connected. Connect your headset or microphone, and I will start listening for my name by myself.', 'a'); } else { wake = false; keep('wake', ''); add(micErr(e), 'a'); } } } else if (!coOn) { stopMic(); setSt('idle'); }
  showWake(); return wake && !!mic;
}
$('wk').onclick = async () => { if (await setWake(!wake)) add('I am listening for my name. Say "Hey ' + callName() + '" and just talk to me. You can cut in while I am speaking. Your voice is turned into text on this computer.', 'a'); };
$('wn').onchange = () => keep('wakeName', $('wn').value.trim());
$('mic').onclick = openTalk; $('ce').onclick = sleepAgain;
/* Tap her to cut in without speaking. */
$('av').onclick = () => { if (cst === 'speaking' || cst === 'thinking') { halt(); listenNow(); } };
const LN = { auto: 'বাংলা + English', bn: 'বাংলা', en: 'English' };
const showLang = () => { $('lg').textContent = $('cl').textContent = 'Language: ' + LN[langMode]; };
$('lg').onclick = $('cl').onclick = () => { langMode = { auto: 'bn', bn: 'en', en: 'auto' }[langMode]; keep('langMode', langMode); if (langMode !== 'auto') { lang = langMode; keep('lang', lang); warm(lang); } showLang(); };
const showVoice = () => { $('vo').textContent = 'Voice: ' + (voiceOn ? 'on' : 'off'); };
$('vo').onclick = () => { voiceOn = !voiceOn; keep('voiceOn', voiceOn ? '1' : ''); showVoice(); if (voiceOn) speak(lang === 'bn' ? 'আচ্ছা, এখন থেকে আমি কথা বলব।' : "Okay, I'll talk to you now."); else if (!coOn) player.clear(); };
/* Choose how she sounds */
const TRY = { bn: 'আরে বস, কী খবর? আজকে অনেক কাজ করছ, একটু রেস্ট নাও তো। বাকিটা আমি দেখছি।', en: "Hey boss, how's it going? You've been working hard today. Take a little break, okay?" };
async function voicesUi() {
  VOICES = await api('voices');
  for (const l of ['bn', 'en']) { const s = $('v' + l), fit = VOICES.filter(v => v.langs.includes(l)), def = (l == 'en' && fit.find(v => !v.online && v.id != 'mac') || fit[0] || {}).id; s.innerHTML = fit.map(v => `<option value="${v.id}">${esc(v.name)}</option>`).join(''); s.value = fit.some(v => v.id == pickVoice(l)) ? pickVoice(l) : def; s.onchange = () => { keep(l === 'bn' ? 'voiceBn' : 'voiceEn', s.value); ready.clear(); test(l); }; }
}
async function test(l) { player.clear(); announcing++; $('vh').textContent = 'Playing...'; const b = await sound(TRY[l], $('v' + l).value).catch(() => null); if (!b) { $('vh').textContent = 'That voice did not answer. It may need the internet.'; announcing = 0; return; } $('vh').textContent = ''; player.q.push({ text: TRY[l], quick: true, buf: Promise.resolve(b) }); player.onIdle = () => { player.onIdle = null; setTimeout(() => { announcing = 0; }, 400); warm(l); }; player.run(); }
$('pbn').onclick = () => test('bn'); $('pen').onclick = () => test('en');
$('vc').onclick = $('cv').onclick = async () => { await voicesUi(); $('vb').style.display = 'flex'; }; $('vx').onclick = () => { $('vb').style.display = 'none'; };

/* ---------------- start ---------------- */
(async () => {
  S = await api('today'); render(); draw(); showVoice(); showLang(); if (S.onboarded && 'Notification' in window && Notification.permission == 'default') Notification.requestPermission(); wb(); if (wake) setWake(true);
  brainUi(); setInterval(() => { if (!busy) brainUi().catch(() => {}); }, 60000); setInterval(async () => { if (!busy) { S = { ...S, ...await api('today') }; render(); } }, 6e5);
  const old = await api('history'); if (old.length) fill(old);
  if (!S.onboarded) { welcome(() => setupUi(true)); return; }
  setupUi(true); if (!old.length) add("Hello! I'm Heer. I can work with your files, open apps, search the web, set reminders and help you study. What shall we do first?", 'a');
})();
