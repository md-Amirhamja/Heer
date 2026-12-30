// Her ears and her mouth. Speech to text always runs on this computer.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fork, execFile } from 'child_process';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import P from './paths.cjs';
import { DIR, have } from './models.js';

// ---------------- the two speech helpers
let seq = 0;
class Helper {
  constructor(mode) { this.mode = mode; this.wait = new Map(); }
  start() {
    if (this.p) return; const p = this.p = fork(path.join(P.APP, 'speech.cjs'), [this.mode, DIR], { serialization: 'advanced', stdio: 'ignore', env: { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/KEY|TOKEN|SECRET/i.test(k))), ELECTRON_RUN_AS_NODE: '1' } });
    p.on('message', m => { const w = this.wait.get(m.id); this.wait.delete(m.id); if (w) m.error ? w[1](new Error(m.error)) : w[0](m.r); });
    const gone = () => { if (this.p === p) this.p = null; for (const w of this.wait.values()) w[1](new Error('The speech part stopped. Try again.')); this.wait.clear(); }; p.on('exit', gone); p.on('error', gone);
  }
  ask(m, ms = 60000) { this.start(); return new Promise((ok, no) => { const id = ++seq, t = setTimeout(() => { this.wait.delete(id); no(new Error('The speech part took too long.')); }, ms); this.wait.set(id, [r => { clearTimeout(t); ok(r); }, e => { clearTimeout(t); no(e); }]); this.p.send({ ...m, id }); }); }
  stop() { this.p?.kill(); this.p = null; }
}
const ears = new Helper('ears'), mouth = new Helper('mouth');
process.on('exit', () => { ears.stop(); mouth.stop(); }); for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => process.exit(0));
export const warm = async k => { if (['bn', 'en', 'lid'].includes(k) || !k) if (have('bn') || have('en')) await ears.ask({ do: 'load' }, 120000).catch(() => {}); if ((k === 'voice' || !k) && have('voice')) await mouth.ask({ do: 'load' }, 120000).catch(() => {}); };

// ---------------- mouth
const ALL = [
  { id: 'en-US-EmmaMultilingualNeural', name: 'Emma, warm and natural', langs: ['bn', 'en'], online: true },
  { id: 'en-US-AvaMultilingualNeural', name: 'Ava, bright and friendly', langs: ['bn', 'en'], online: true },
  { id: 'bn-BD-NabanitaNeural', name: 'Nabanita, Bangladeshi', langs: ['bn'], online: true, rate: '+8%' },
  { id: 'bn-IN-TanishaaNeural', name: 'Tanishaa, Kolkata', langs: ['bn'], online: true, rate: '+14%' },
  { id: 'af_heart', name: 'Heart, private (offline)', langs: ['en'] },
  { id: 'af_bella', name: 'Bella, private (offline)', langs: ['en'] },
  { id: 'system', name: P.mac ? 'Mac voice (offline, robotic)' : 'Windows voice (offline, robotic)', langs: P.mac ? ['bn', 'en'] : ['en'], when: P.mac || P.win },
];
export const voices = () => ALL.filter(v => v.when !== false && (v.online || v.id === 'system' || have('voice')));
export const isBangla = t => /[\u0980-\u09FF]/.test(t);
/** What is written is not always what a person would say. */
export const spoken = t => t.replace(/```[\s\S]*?```/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/[*#_`~|>]/g, '').replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').replace(/^\s*[-•]\s+/gm, '').replace(/\s+/g, ' ').trim();
let agent; if (process.env.HTTPS_PROXY) try { agent = new (await import('https-proxy-agent')).HttpsProxyAgent(process.env.HTTPS_PROXY); } catch {}
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
async function online(text, v) {
  const t = new MsEdgeTTS(agent ? { agent } : undefined);
  try {
    await t.setMetadata(v.id, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3); const { audioStream } = t.toStream(esc(text), { rate: v.rate || '+0%' }), out = [];
    await new Promise((ok, no) => { const w = setTimeout(() => no(new Error('slow')), 10000); audioStream.on('data', c => out.push(c)); audioStream.on('end', () => { clearTimeout(w); ok(); }); audioStream.on('close', () => { clearTimeout(w); ok(); }); audioStream.on('error', e => { clearTimeout(w); no(e); }); });
    const b = Buffer.concat(out); if (b.length < 500) throw new Error('empty'); return b;
  } finally { try { t.close(); } catch {} }
}
function wav(samples, rate) { const f = new Float32Array(samples.buffer, samples.byteOffset, samples.byteLength / 4), b = Buffer.alloc(44 + f.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + f.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(f.length * 2, 40); for (let i = 0; i < f.length; i++) b.writeInt16LE(Math.max(-1, Math.min(1, f[i])) * 32767, 44 + i * 2); return b; }
function system(text) {
  const f = path.join(os.tmpdir(), `heer-${Date.now()}-${Math.random().toString(36).slice(2)}.wav`);
  return new Promise((ok, no) => {
    const end = e => { if (e) return no(e); const b = fs.readFileSync(f); fs.unlink(f, () => {}); ok(b); };
    if (P.mac) execFile('/usr/bin/say', ['-v', isBangla(text) ? 'Piya' : 'Samantha', '-o', f, '--data-format=LEI16@22050', text], { timeout: 30000 }, e => e ? execFile('/usr/bin/say', ['-o', f, '--data-format=LEI16@22050', text], { timeout: 30000 }, end) : end());
    else execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; try{$s.SelectVoiceByHints("Female")}catch{}; $s.SetOutputToWaveFile($env:H_FILE); $s.Speak($env:H_TEXT); $s.Dispose()'], { timeout: 30000, windowsHide: true, env: { ...process.env, H_FILE: f, H_TEXT: text } }, end);
  });
}
export async function speak(text, want) {
  text = spoken(text).slice(0, 1200); if (!/[\p{L}\p{N}]/u.test(text)) return null;
  const lang = isBangla(text) ? 'bn' : 'en', fits = voices().filter(v => v.langs.includes(lang)), first = fits.find(v => v.id === want) || (lang === 'en' ? fits.find(v => !v.online && v.id !== 'system') : null) || fits[0];
  for (const v of [first, ...fits.filter(v => v !== first)].filter(Boolean)) {
    try {
      if (v.id === 'system') return { data: await system(text), type: 'audio/wav', voice: v.id };
      if (v.online) return { data: await online(text, v), type: 'audio/mpeg', voice: v.id };
      const r = await mouth.ask({ do: 'speak', text, voice: v.id }, 25000); return { data: wav(r.samples, r.rate), type: 'audio/wav', voice: v.id };
    } catch {}
  }
  return null;
}

// ---------------- ears
/** buf is a 16 kHz mono 16-bit WAV. Returns {text, lang, en, bn}. */
export async function hear(buf, lang = 'auto') {
  if (!have('bn') && !have('en')) throw new Error('Her hearing is not installed yet. Press Set up.');
  const n = Math.floor((buf.length - 44) / 2), s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = buf.readInt16LE(44 + i * 2) / 32768;
  const r = await ears.ask({ do: 'hear', samples: s, lang });
  for (const k of ['text', 'en', 'bn']) r[k] = r[k].replace(/\s+/g, ' ').trim();
  if (/^(uh+|um+|hmm+|mm+|yeah|you|okay)?[.,!?\s]*$/i.test(r.text) && r.lang === 'en' && r.sure < -.6) r.text = ''; // noise
  return r;
}
