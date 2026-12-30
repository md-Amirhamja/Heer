// Everything Heer downloads once, with progress: her brain (through Ollama), her hearing and her offline voice.
import fs from 'fs';
import os from 'os';
import path from 'path';
import P from './paths.cjs';
import { OLLAMA } from './brain.js';

export const DIR = path.join(P.HOME, 'speech');
const hf = (repo, files) => files.map(([f, size]) => ({ url: `https://huggingface.co/${repo}/resolve/main/${f}`, name: f, size }));
export const PACKS = {
  bn: { title: 'Hearing Bangla', files: hf('Sporer/sherpa-onnx-nemo-fastconformer-ctc-bn-int8', [['model.int8.onnx', 138068943], ['tokens.txt', 15835]]) },
  en: { title: 'Hearing English', files: hf('csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8', [['encoder.int8.onnx', 652282309], ['decoder.int8.onnx', 7257753], ['joiner.int8.onnx', 1739080], ['tokens.txt', 9384]]) },
  lid: { title: 'Telling languages apart', files: hf('csukuangfj/sherpa-onnx-whisper-tiny', [['tiny-encoder.int8.onnx', 12937772], ['tiny-decoder.int8.onnx', 89855401]]) },
  turn: { title: 'Knowing when you have finished speaking', files: hf('pipecat-ai/smart-turn-v3', [['smart-turn-v3.2-cpu.onnx', 8679182]]) },
  voice: { title: 'Offline voice', repo: 'csukuangfj/kokoro-int8-multi-lang-v1_0', skip: /^(dict|test_wavs)\/|zh|\.fst$|\.md$|LICENSE|gitattributes/, size: 150e6 },
};
export const file = (pack, name) => path.join(DIR, pack, name);
export const have = pack => fs.existsSync(path.join(DIR, pack, '.done'));
export const suggested = () => { const gb = os.totalmem() / 1073741824; return gb >= 31 ? 'gemma4:26b' : gb >= 15 ? 'gemma4:e4b-it-qat' : 'gemma4:e2b'; };
const SIZE = { 'gemma4:26b': 18.7e9, 'gemma4:e4b-it-qat': 6.1e9, 'gemma4:e2b': 4.6e9 };

export const state = { running: false, error: '', items: {} }; // items: key -> {title, done, total, ok}
async function grab(url, to, onBytes) {
  if (fs.existsSync(to)) return onBytes(fs.statSync(to).size);
  const part = to + '.part'; fs.mkdirSync(path.dirname(to), { recursive: true });
  for (let t = 0; ; t++) {
    try {
      const have = fs.existsSync(part) ? fs.statSync(part).size : 0, r = await fetch(url, { headers: have ? { range: `bytes=${have}-` } : {} });
      if (r.status === 416) { fs.unlinkSync(part); continue; } if (!r.ok) throw new Error(`The download site answered ${r.status}.`);
      const more = r.status === 206, out = fs.createWriteStream(part, { flags: more ? 'a' : 'w' }); let n = more ? have : 0; onBytes(n, true);
      for await (const c of r.body) { if (!out.write(c)) await new Promise(ok => out.once('drain', ok)); n += c.length; onBytes(n, true); }
      await new Promise((ok, no) => out.end(e => e ? no(e) : ok())); const want = +(r.headers.get('content-length') || 0) + (more ? have : 0); if (want && !r.headers.get('content-encoding') && n < want) throw new Error('The download was cut off.');
      fs.renameSync(part, to); return;
    } catch (e) { if (t >= 4) throw e; await new Promise(r => setTimeout(r, 1500 * (t + 1))); }
  }
}
export async function getPack(key, item = {}) {
  const p = PACKS[key]; Object.assign(item, { title: p.title, done: 0, total: p.size || p.files.reduce((s, f) => s + f.size, 0), ok: have(key) }); if (item.ok) return;
  let files = p.files;
  if (!files) { const m = await (await fetch(`https://huggingface.co/api/models/${p.repo}?blobs=true`)).json(); files = m.siblings.filter(s => !p.skip.test(s.rfilename)).map(s => ({ url: `https://huggingface.co/${p.repo}/resolve/main/${s.rfilename.split('/').map(encodeURIComponent).join('/')}`, name: s.rfilename, size: s.size })); item.total = files.reduce((s, f) => s + f.size, 0); }
  const got = {}, q = [...files].sort((a, b) => b.size - a.size), work = async () => { for (let f; (f = q.shift());) await grab(f.url, file(key, f.name), n => { got[f.name] = n; item.done = Object.values(got).reduce((a, b) => a + b, 0); }); };
  await Promise.all([work(), work(), work(), work()]);
  fs.writeFileSync(path.join(DIR, key, '.done'), ''); item.ok = true;
}
async function getBrain(model, item) {
  Object.assign(item, { title: `Offline brain (${model})`, done: 0, total: SIZE[model] || 0, ok: false });
  const r = await fetch(OLLAMA + '/api/pull', { method: 'POST', body: JSON.stringify({ model }) }); let b = ''; const dec = new TextDecoder(), parts = {};
  for await (const c of r.body) { b += dec.decode(c, { stream: true }); let i; while ((i = b.indexOf('\n')) >= 0) { const l = b.slice(0, i); b = b.slice(i + 1); if (!l.trim()) continue; const j = JSON.parse(l); if (j.error) throw new Error(j.error); if (j.total) { parts[j.digest || j.status] = [j.completed || 0, j.total]; const v = Object.values(parts); item.done = v.reduce((s, x) => s + x[0], 0); item.total = Math.max(item.total, v.reduce((s, x) => s + x[1], 0)); } if (j.status === 'success') item.ok = true; } }
  if (!item.ok) throw new Error('The brain did not finish downloading.');
}
/** Downloads whatever is missing. brain: a model name, or '' to skip. */
export async function install({ brain, onDone }) {
  if (state.running) return; Object.assign(state, { running: true, error: '', items: {} });
  const jobs = Object.keys(PACKS).filter(k => !have(k)).map(k => [k, i => getPack(k, i)]); if (brain) jobs.push(['brain', i => getBrain(brain, i)]);
  for (const [k] of jobs) state.items[k] = { title: k === 'brain' ? `Offline brain (${brain})` : PACKS[k].title, done: 0, total: 0, ok: false };
  const res = await Promise.allSettled(jobs.map(async ([k, f]) => { await f(state.items[k]); await onDone?.(k); }));
  state.error = res.filter(r => r.status === 'rejected').map(r => r.reason.message).join(' '); state.running = false;
}
