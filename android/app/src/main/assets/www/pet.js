/* The cat on the desktop. It only knows three things about Heer: she works, she is done, she was opened. */
const R = document.documentElement, S = document.querySelector('svg'), cat = document.getElementById('cat'), look = document.getElementById('look'), P = window.pet;
let mode = 'idle', since = 0, tapped = null, walking = false, over = false, wake = 0;
const cls = (c, ms) => new Promise(r => { R.classList.remove(c); void S.getBoundingClientRect(); R.classList.add(c); setTimeout(() => { R.classList.remove(c); r(); }, ms); });
function work() { clearTimeout(wake); mode = 'sleep'; since = Date.now(); R.classList.remove('jump', 'hop'); R.classList.add('sleep'); }
function done() { if (mode !== 'sleep') return; clearTimeout(wake); wake = setTimeout(async () => { R.classList.remove('sleep'); mode = 'jump'; await cls('jump', 1500); if (mode === 'jump') mode = 'idle'; }, Math.max(150, 1100 - (Date.now() - since))); }
P.on(s => s === 'work' ? work() : s === 'done' ? done() : s === 'hello' && mode === 'idle' && cls('jump', 1500));
/* A little walk now and then: small hops, never while you hold it or while Heer works. */
async function walk() {
  if (mode !== 'idle' || walking || over || tapped || matchMedia('(prefers-reduced-motion:reduce)').matches) return; walking = true; let dir = Math.random() < .5 ? -1 : 1;
  for (let n = 3 + Math.floor(Math.random() * 5); n && mode === 'idle' && !tapped && !over; n--) {
    look.setAttribute('transform', `translate(${dir * 5} 0)`); const h = cls('hop', 460), t0 = performance.now(); let gone = 0;
    await new Promise(r => { const f = async t => { const k = Math.min(1, (t - t0) / 380), x = Math.round(26 * innerWidth / 240 * k * 1.3); if (x > gone) { P.move(dir * (x - gone)); gone = x; } k < 1 && !tapped ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); await h; if (await P.edge(dir)) dir = -dir; await new Promise(r => setTimeout(r, 90));
  }
  look.removeAttribute('transform'); walking = false;
}
(function plan() { setTimeout(() => { walk(); plan(); }, 14000 + Math.random() * 22000); })();
/* Only the cat itself takes clicks. Around it, clicks go to whatever is behind. */
addEventListener('mousemove', e => {
  if (tapped) { if (Math.hypot(e.screenX - tapped.x, e.screenY - tapped.y) > 5 && !tapped.drag) { tapped.drag = true; R.classList.add('held'); P.grab(); } if (tapped.drag) P.drag(); return; }
  const on = !!e.target.closest?.('#cat'); if (on !== over) { over = on; P.over(on); }
  const b = S.getBoundingClientRect(), x = (e.clientX - b.width / 2) / b.width * 9, y = (e.clientY - b.height * .54) / b.height * 7; if (!walking) look.setAttribute('transform', `translate(${Math.max(-5, Math.min(5, x)).toFixed(1)} ${Math.max(-4, Math.min(4, y)).toFixed(1)})`);
});
document.addEventListener('mouseleave', () => { if (!tapped) { over = false; P.over(false); look.removeAttribute('transform'); } });
cat.addEventListener('pointerdown', e => { if (e.button) return; cat.setPointerCapture(e.pointerId); tapped = { x: e.screenX, y: e.screenY, drag: false }; });
const up = () => { if (!tapped) return; const t = tapped; tapped = null; R.classList.remove('held'); if (t.drag) return P.drop(); if (mode === 'idle') cls('hop', 460); P.tap(); };
cat.addEventListener('pointerup', up); cat.addEventListener('pointercancel', () => { tapped = null; R.classList.remove('held'); P.drop(); }); cat.addEventListener('contextmenu', e => { e.preventDefault(); P.menu(); });
