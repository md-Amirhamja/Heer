/* The music player in the corner. YouTube plays in its own closed frame: its code never runs inside Heer's page. */
const YT = 'https://www.youtube-nocookie.com';
const Music = {
  list: [], at: 0, any: false, playing: false, vol: +store('musicVol', 70), fr: null, au: null, tries: 0, t: 0,
  get on() { return $('mu').style.display === 'flex'; },
  do(m) {
    if (m.list) { this.list = m.list; this.at = m.at || 0; this.any = !!m.any; this.tries = 0; return this.load(); }
    if (!this.on) return; const v = d => { this.vol = Math.max(5, Math.min(100, this.vol + d)); keep('musicVol', this.vol); this.level(); };
    ({ pause: () => this.pause(), resume: () => this.resume(), stop: () => this.stop(), next: () => this.step(1), previous: () => this.step(-1), louder: () => v(20), quieter: () => v(-20), volume: () => { this.vol = 0; v(+m.value || 50); } })[m.do]?.();
  },
  load() {
    const x = this.list[this.at]; if (!x) return this.stop(); this.kill(); $('mu').style.display = 'flex'; $('mut').textContent = x.title; $('mub').textContent = x.by || ''; this.wait = true; this.ui();
    if (x.file) { const a = this.au = new Audio('/media/' + x.file + '?k=' + encodeURIComponent(x.k)); a.onplaying = () => this.state(1); a.onpause = () => this.state(2); a.onended = () => this.state(0); a.onerror = () => this.fail(); this.level(); a.play().catch(() => this.fail()); $('muv').hidden = true; return; }
    $('muv').hidden = false; const f = this.fr = document.createElement('iframe'); f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.title = 'YouTube'; f.src = `${YT}/embed/${x.id}?autoplay=1&enablejsapi=1&playsinline=1&rel=0&origin=${encodeURIComponent(location.origin)}`;
    f.onload = () => { const hi = () => { if (this.fr !== f) return clearInterval(k); this.post({ event: 'listening', id: 1, channel: 'widget' }); for (const e of ['onStateChange', 'onError', 'onReady']) this.cmd('addEventListener', [e]); }, k = setInterval(hi, 700); hi(); setTimeout(() => clearInterval(k), 5000); };
    $('muv').replaceChildren(f); clearTimeout(this.t); this.t = setTimeout(() => { if (this.fr === f && this.wait) this.fail(); }, 15000);
  },
  post(o) { try { this.fr?.contentWindow.postMessage(JSON.stringify(o), YT); } catch {} }, cmd(func, args = []) { this.post({ event: 'command', func, args, id: 1, channel: 'widget' }); },
  state(s) { if (s === 1) { this.wait = false; this.playing = true; this.level(); } else if (s === 2) this.playing = false; else if (s === 0 && this.playing) { this.playing = false; if (this.any && this.at < this.list.length - 1) return this.step(1); } this.ui(); },
  /* If one does not start: for "any music" take the next, but a song that was asked for opens on YouTube itself. */
  fail() { clearTimeout(this.t); if (this.any && this.tries++ < 5 && this.at < this.list.length - 1) { this.at++; return this.load(); } const x = this.list[this.at]; this.stop(); if (x?.id) { api('music/open', { id: x.id }); add('YouTube does not let me play this one here, so I opened it in your browser.', 'a'); } else add('I could not play this file.', 'a'); },
  pause() { this.held = false; this.au ? this.au.pause() : this.cmd('pauseVideo'); this.playing = false; this.ui(); }, resume() { this.au ? this.au.play().catch(() => {}) : this.cmd('playVideo'); },
  step(d) { this.tries = 0; const n = this.list.length; for (let i = 0; i < n; i++) { this.at = (this.at + d + n) % n; if (this.list[this.at].here !== false) break; } this.load(); },
  /* Quiet while you and Heer talk, back again afterwards. */
  level() { const v = coOn || player.busy ? Math.min(this.vol, 12) : this.vol; if (v === this.now && !this.wait) return; this.now = v; if (this.au) this.au.volume = v / 100; else { this.cmd('unMute'); this.cmd('setVolume', [v]); } },
  kill() { clearTimeout(this.t); this.fr?.remove(); this.fr = null; if (this.au) { this.au.onpause = this.au.onerror = null; this.au.pause(); this.au.src = ''; this.au = null; } this.playing = false; this.now = null; },
  stop() { this.kill(); $('mu').style.display = 'none'; }, ui() { $('mup').textContent = this.playing || this.wait ? 'Pause' : 'Play'; },
};
addEventListener('message', e => { if (e.origin !== YT || !Music.fr || e.source !== Music.fr.contentWindow) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m.event === 'onStateChange') Music.state(+m.info); else if (m.event === 'infoDelivery' && m.info && 'playerState' in m.info) Music.state(m.info.playerState); else if (m.event === 'onError') Music.fail(); });
setInterval(() => { if (Music.on && Music.playing) Music.level(); }, 250);
$('mup').onclick = () => Music.playing || Music.wait ? Music.pause() : Music.resume(); $('mun').onclick = () => Music.step(1); $('mul').onclick = () => Music.do({ do: 'quieter' }); $('muh').onclick = () => Music.do({ do: 'louder' }); $('mux').onclick = () => Music.stop();
