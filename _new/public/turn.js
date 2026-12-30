/* Has the person finished, or are they only thinking? Uses the "smart turn" model on the last 8 seconds of sound.
   The features are the same ones Whisper uses: an 80-band log-mel picture of the sound. */
(function (g) {
  const N = 400, HOP = 160, BANDS = 80, LEN = 128000, FR = 800, BINS = 201;
  const win = Float64Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N));
  const cos = Float64Array.from({ length: N }, (_, i) => Math.cos(2 * Math.PI * i / N)), sin = Float64Array.from({ length: N }, (_, i) => Math.sin(2 * Math.PI * i / N));
  const toMel = f => f < 1000 ? f / (200 / 3) : 15 + Math.log(f / 1000) / (Math.log(6.4) / 27), toHz = m => m < 15 ? m * 200 / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27);
  const pts = Array.from({ length: BANDS + 2 }, (_, i) => toHz(toMel(8000) * i / (BANDS + 1)));
  const bank = Array.from({ length: BANDS }, (_, b) => { const [l, c, r] = pts.slice(b, b + 3), o = []; for (let k = 0; k < BINS; k++) { const f = k * 8000 / (BINS - 1), w = Math.max(0, Math.min((f - l) / (c - l), (r - f) / (r - c))) * 2 / (r - l); if (w > 0) o.push([k, w]); } return o; });
  /* 400 = 16 x 25: 16 short transforms joined together, about ten times faster than the direct sum. */
  const P = 16, Q = 25, re = new Float64Array(N), im = new Float64Array(N);
  function power(x, out) {
    for (let p = 0; p < P; p++) for (let k = 0; k < Q; k++) { let a = 0, b = 0; for (let q = 0; q < Q; q++) { const t = (q * k * P) % N, v = x[p + q * P]; a += v * cos[t]; b -= v * sin[t]; } re[p * Q + k] = a; im[p * Q + k] = b; }
    for (let k = 0; k < BINS; k++) { let a = 0, b = 0; const m = k % Q; for (let p = 0; p < P; p++) { const t = (p * k) % N, c = cos[t], s = sin[t], r = re[p * Q + m], i = im[p * Q + m]; a += r * c + i * s; b += i * c - r * s; } out[k] = a * a + b * b; }
  }
  function features(audio) {
    const x = new Float64Array(LEN), a = audio.length > LEN ? audio.subarray(audio.length - LEN) : audio; x.set(a, LEN - a.length);
    let m = 0; for (const v of x) m += v; m /= LEN; let d = 0; for (const v of x) d += (v - m) ** 2; d = Math.sqrt(d / LEN + 1e-7); for (let i = 0; i < LEN; i++) x[i] = (x[i] - m) / d;
    const at = i => x[i < 0 ? -i : i >= LEN ? 2 * LEN - 2 - i : i], f = new Float64Array(N), pw = new Float64Array(BINS), out = new Float32Array(BANDS * FR); let top = -99;
    for (let t = 0; t < FR; t++) { for (let i = 0; i < N; i++) f[i] = at(t * HOP - N / 2 + i) * win[i]; power(f, pw); for (let b = 0; b < BANDS; b++) { let s = 0; for (const [k, w] of bank[b]) s += pw[k] * w; const v = Math.log10(Math.max(s, 1e-10)); out[b * FR + t] = v; if (v > top) top = v; } }
    for (let i = 0; i < out.length; i++) out[i] = (Math.max(out[i], top - 8) + 4) / 4; return out;
  }
  g.turnFeatures = features;
})(globalThis);
