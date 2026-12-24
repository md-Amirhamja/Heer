// Runs in its own process: hearing ("ears") or the offline voice ("mouth"). Nothing here uses the internet.
const fs = require('fs'), path = require('path'), sherpa = require('sherpa-onnx-node');
const [mode, DIR] = process.argv.slice(2), f = (...p) => path.join(DIR, ...p), have = p => fs.existsSync(f(p, '.done'));
const threads = Math.max(2, Math.min(4, Math.floor(require('os').cpus().length / 2)));
let bn, en, lid, tts; const feat = { sampleRate: 16000, featureDim: 80 };
function load() {
  if (mode === 'ears') {
    if (!bn && have('bn')) bn = new sherpa.OfflineRecognizer({ featConfig: feat, modelConfig: { nemoCtc: { model: f('bn', 'model.int8.onnx') }, tokens: f('bn', 'tokens.txt'), numThreads: threads, provider: 'cpu', debug: 0 } });
    if (!en && have('en')) en = new sherpa.OfflineRecognizer({ featConfig: feat, modelConfig: { transducer: { encoder: f('en', 'encoder.int8.onnx'), decoder: f('en', 'decoder.int8.onnx'), joiner: f('en', 'joiner.int8.onnx') }, tokens: f('en', 'tokens.txt'), modelType: 'nemo_transducer', numThreads: threads, provider: 'cpu', debug: 0 } });
    if (!lid && have('lid')) lid = new sherpa.SpokenLanguageIdentification({ whisper: { encoder: f('lid', 'tiny-encoder.int8.onnx'), decoder: f('lid', 'tiny-decoder.int8.onnx') }, numThreads: threads, provider: 'cpu' });
  } else if (!tts && have('voice')) {
    tts = new sherpa.OfflineTts({ model: { kokoro: { model: f('voice', 'model.int8.onnx'), voices: f('voice', 'voices.bin'), tokens: f('voice', 'tokens.txt'), dataDir: f('voice', 'espeak-ng-data'), lexicon: f('voice', 'lexicon-us-en.txt') }, numThreads: threads, provider: 'cpu', debug: 0 }, maxNumSentences: 1 });
  }
}
const run = (r, samples) => { const s = r.createStream(); s.acceptWaveform({ sampleRate: 16000, samples }); r.decode(s); return r.getResult(s); };
const mean = a => a && a.length ? a.reduce((x, y) => x + y, 0) / a.length : -9;
/** want: 'bn', 'en' or 'auto'. With auto both are tried and the more believable one wins. */
function hear(samples, want) {
  const need = l => want === l || want === 'auto', out = { en: '', bn: '' };
  if (!bn && !en) throw new Error('not installed');
  let sure = -9, code = '';
  if (en && (need('en') || !bn)) { const r = run(en, samples); out.en = r.text.trim(); sure = mean(r.ys_log_probs || r.ysLogProbs); }
  if (want === 'auto' && lid && bn && en) { const s = lid.createStream(); s.acceptWaveform({ sampleRate: 16000, samples }); code = lid.compute(s); }
  const isEn = !bn || want === 'en' || (want === 'auto' && en && out.en && ((code === 'en' && (sure > -.4 || sure === -9)) || sure > -.09));
  if (bn && (!isEn || want === 'auto')) out.bn = run(bn, samples).text.trim();
  return { ...out, lang: isEn ? 'en' : 'bn', text: isEn ? out.en : out.bn, code, sure: +sure.toFixed(2) };
}
const SID = { af_bella: 2, af_heart: 3, bf_emma: 21, am_michael: 16 };
process.on('message', m => {
  try {
    load(); let r;
    if (m.do === 'load') r = { ok: true, bn: !!bn, en: !!en, tts: !!tts };
    else if (m.do === 'hear') r = hear(new Float32Array(m.samples.buffer, m.samples.byteOffset, m.samples.byteLength / 4), m.lang);
    else if (m.do === 'speak') { if (!tts) throw new Error('not installed'); const a = tts.generate({ text: m.text, sid: SID[m.voice] ?? 3, speed: m.speed || 1.05, enableExternalBuffer: false }); r = { samples: Buffer.from(a.samples.buffer, a.samples.byteOffset, a.samples.byteLength), rate: a.sampleRate }; }
    process.send({ id: m.id, r });
  } catch (e) { process.send({ id: m.id, error: e.message }); }
});
process.on('disconnect', () => process.exit(0));
