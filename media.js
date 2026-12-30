// Finding music: YouTube (no key needed) or the audio files already on this computer.
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
const AUDIO = /\.(mp3|m4a|aac|flac|wav|ogg|opus)$/i, UA = { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36', 'accept-language': 'en' };
export const state = { q: '', list: [], at: 0, t: 0 }; // the last search, so "the second one" or "next" is understood
const secs = t => t ? t.split(':').reduce((a, x) => a * 60 + +x, 0) : 0;
/** Reads the video list out of a YouTube results page. */
export function parseYouTube(html) {
  const m = /ytInitialData\s*=\s*(\{.+?\})\s*;\s*<\/script>/s.exec(html); if (!m) return []; const out = [], seen = new Set();
  const walk = o => { if (!o || typeof o !== 'object') return; const v = o.videoRenderer; if (v?.videoId && /^[\w-]{11}$/.test(v.videoId) && !seen.has(v.videoId)) { seen.add(v.videoId); out.push({ id: v.videoId, title: v.title?.runs?.map(r => r.text).join('') || 'Video', by: (v.ownerText?.runs?.[0]?.text || '').split('\n')[0].slice(0, 60), secs: secs(v.lengthText?.simpleText) }); } for (const k in o) walk(o[k]); };
  try { walk(JSON.parse(m[1])); } catch {} return out;
}
export async function youtube(q, signal) {
  const r = await fetch('https://www.youtube.com/results?hl=en&search_query=' + encodeURIComponent(q), { headers: UA, signal: AbortSignal.any([AbortSignal.timeout(9000), ...(signal ? [signal] : [])]) });
  if (!r.ok) throw new Error('YouTube did not answer.'); const L = parseYouTube(await r.text()); if (!L.length) throw new Error('YouTube found nothing for that.'); return L;
}
/** YouTube lets some videos play only on its own site. Asks which of these may play here. */
async function allowed(L, signal) {
  await Promise.all(L.map(async x => { if (x.here !== undefined) return; try { const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + x.id), { signal: AbortSignal.any([AbortSignal.timeout(2500), ...(signal ? [signal] : [])]) }); x.here = r.ok; } catch { x.here = true; } })); return L;
}
const main = t => new Set(short(t).toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(w => w.length > 1 && !/^(song|official|video|audio|music|lyrics?|full|new|hd|the|by|ft|feat)$/.test(w)));
/** The same song from someone else, if the wanted one may not play here. Never a different song. */
export function same(L, at) {
  const want = main(L[at].title); if (!want.size) return -1;
  return L.findIndex((x, i) => i !== at && x.here && (() => { const h = main(x.title); return [...want].every(w => h.has(w)); })() && (!x.secs || !L[at].secs || Math.abs(x.secs - L[at].secs) < 45));
}
const files = new Map(); // id -> path. Only files found here can be streamed.
export const file = id => files.get(id);
export function local(q = '') {
  const out = [], dirs = [path.join(os.homedir(), 'Music'), path.join(os.homedir(), 'Downloads')], w = q.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(x => x.length > 1 && !/^(song|songs|music|gan|গান)$/.test(x)); let n = 0;
  const go = (d, deep) => { let N; try { N = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of N) { if (++n > 20000 || e.name.startsWith('.')) continue; const f = path.join(d, e.name); if (e.isDirectory()) { if (deep) go(f, deep - 1); } else if (e.isFile() && AUDIO.test(e.name) && w.every(x => f.toLowerCase().includes(x))) { const id = crypto.createHash('sha1').update(f).digest('hex').slice(0, 16); files.set(id, f); out.push({ file: id, title: e.name.replace(AUDIO, ''), by: 'On this computer', secs: 0 }); } } };
  for (const d of dirs) go(d, 4); return out;
}
const mix = L => L.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const ANY = ['popular bangla songs', 'bangla new songs', 'arijit singh best songs', 'relaxing music', 'popular english songs'];
/** query: what to play ('' = anything nice). which: 1, 2, 3 = that one from the last search. */
export async function find({ query = '', which = 0, mine = false, again = false }, { online, signal }) {
  query = query.trim();
  if ((which || again) && state.list.length) { state.at = again ? state.at : Math.min(which, state.list.length) - 1; state.any = false; state.t = Date.now(); const x = state.list[state.at]; if (x.id) await allowed([x], signal); state.only = !!x.id && !x.here; return state; }
  if ((which || again) && state.q) query = state.q;
  let list = [], any = !query;
  if (mine || !online) { list = local(query); if (any) list = mix(list); if (!list.length) throw new Error(mine ? 'I found no music files in your Music or Downloads folder.' : 'There is no internet, and I found no matching music file on this computer.'); }
  else {
    const q = any ? ANY[Math.floor(Math.random() * ANY.length)] : query; list = await youtube(q, signal);
    const song = list.filter(x => x.secs >= 60 && x.secs <= 900); if (!/\b(live|lecture|full|movie|natok|episode|news|class|podcast|mix|playlist|hour)\b|নাটক|সিনেমা|খবর|ক্লাস/i.test(q) && song.length) list = song; if (any) list = mix(list.slice(0, 12));
  }
  Object.assign(state, { q: query || state.q, list: list.slice(0, 15), at: Math.max(0, Math.min(which || 1, list.length) - 1), any, t: Date.now() });
  const x = state.list[state.at]; state.only = false; if (x?.id) { await allowed(state.list.slice(0, 8), signal); if (!x.here) { const i = any ? state.list.findIndex(y => y.here) : same(state.list, state.at); if (i >= 0) state.at = i; else state.only = true; } }
  return state;
}
export const short = t => t.split(/\s*[|｜•]\s*|\s+[-–]\s+(?=official|lyric|music video|full)/i)[0].replace(/\s*[([](official|lyric|audio|video|full|hd|4k|visuali)[^)\]]*[)\]]/ig, '').trim().slice(0, 70) || t.slice(0, 70);
