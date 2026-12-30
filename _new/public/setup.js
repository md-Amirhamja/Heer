/* First start, repairs, and connecting an online brain. */
const GB = n => n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : Math.round(n / 1e6) + ' MB', openBox = (id, on) => { $(id).style.display = on ? 'flex' : 'none'; };
const OLL = { darwin: 'https://ollama.com/download/mac', win32: 'https://ollama.com/download/windows', linux: 'https://ollama.com/download/linux' };
let suT = 0;
async function setupUi(quiet) {
  clearTimeout(suT); let s; try { s = await api('setup'); } catch { return; }
  const items = Object.values(s.items || {}), ready = (s.brain || s.cloud) && s.speech;
  if (quiet && ready && !s.running) return; openBox('su', true);
  const row = (t, d, ok, pct) => `<div class="job"><div class="t"><span>${esc(t)}</span><small class="${ok ? 'done' : ''}">${d}</small></div>${pct != null ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ''}</div>`;
  let h = '';
  if (!s.ollama) h += `<div class="job"><div class="t"><span>1. The engine for her offline brain</span></div><p class="note">Heer thinks with Ollama, a free program. <a href="${OLL[s.system] || OLL.linux}" target="_blank" rel="noreferrer">Download Ollama</a>, install it, and come back here. This window notices by itself.<br>If your computer is not strong (less than 8 GB of memory), skip this and connect an online brain with the <b>Brain</b> button.</p></div>`;
  if (items.length) h += items.map(i => row(i.title, i.ok ? 'Ready' : i.total ? `${GB(i.done)} of ${GB(i.total)}` : 'Waiting', i.ok, i.ok ? 100 : i.total ? Math.min(99, 100 * i.done / i.total) : 0)).join('');
  else h += row(`Offline brain (${s.suggested}, fits ${s.memory} GB of memory)`, s.brain ? 'Ready' : { 'gemma4:26b': '18.7 GB', 'gemma4:e4b-it-qat': '6.1 GB' }[s.suggested] || '4.6 GB', s.brain) + row('Hearing Bangla and English', s.speech ? 'Ready' : '0.9 GB', s.speech) + row('Offline English voice', s.voice ? 'Ready' : '0.2 GB', s.voice);
  if (s.error) h += `<p class="note" style="color:#ffb086">${esc(s.error)} Press Download to go on where it stopped.</p>`;
  else if (s.brain && s.speech && s.voice) h += '<p class="note">Everything is ready. Say "Hey Heer", or press the microphone in the chat box.</p>';
  else if (!s.running) h += '<p class="note">This is downloaded once. After that she works without internet.</p>';
  $('sub').innerHTML = h; const busyNow = Object.keys(s.items || {}).length && s.running && items.some(i => !i.ok);
  $('sug').hidden = busyNow || (s.brain && s.speech && s.voice); $('sug').textContent = s.ollama ? 'Download' : 'Download hearing and voice'; $('sug').onclick = async () => { $('sug').hidden = true; await api('setup', { brain: s.ollama }); suT = setTimeout(setupUi, 400); };
  if ($('su').style.display === 'flex') suT = setTimeout(setupUi, busyNow ? 900 : 4000);
}
$('ss').onclick = () => setupUi(); $('sux').onclick = () => { clearTimeout(suT); openBox('su', false); brainUi(); };
let PV = [];
async function brainBox() {
  await brainUi(); PV = PV.length ? PV : await api('providers'); openBox('cb', true);
  $('cbn').innerHTML = `<p style="margin:0">${B.mode === 'cloud' ? `Now using <b>${esc(B.cloud.name)}</b> (${esc(B.cloud.model)}), online.` : `Now using the <b>private offline brain</b>${B.local ? ` (${esc(B.local)})` : ''}.`}</p><p class="note">An online brain is much smarter, for hard questions, long writing and code. With it on, your messages, what you told her in "About me", what she remembers about you, and files she reads for you go to that company.</p>`;
  $('cbs').innerHTML = PV.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join(''); $('cbs').value = B.cloud ? B.cloud.id : 'gemini'; $('cbk').value = ''; $('cbmr').hidden = true; hint();
}
function hint(t) {
  const p = PV.find(x => x.id === $('cbs').value) || {}, saved = B.cloud && B.cloud.id === p.id;
  $('cbh').innerHTML = t ? esc(t) : `${{ gemini: 'Gemini has a free plan with daily limits. On the free plan Google may use what you send to improve its products, so keep private things offline. ', claude: 'Paid per use. Very good at writing, thinking and doing tasks. ', openai: 'Paid per use. ' }[p.id] || ''}<a href="${p.keys}" target="_blank" rel="noreferrer">Get a key</a>. It is saved only on this computer.${saved ? ' A key is already saved.' : ''}`;
  $('cbd').hidden = !saved; $('cbo').hidden = B.mode !== 'cloud'; $('cbg').textContent = saved && !$('cbk').value ? (B.mode === 'cloud' ? 'Check models' : 'Use ' + p.name) : 'Connect';
}
$('cbs').onchange = () => { $('cbmr').hidden = true; hint(); }; $('cbk').oninput = () => hint();
async function connect(model) {
  hint('Checking...'); const key = $('cbk').value.trim(), id = $('cbs').value, r = await api('connect', { id, ...(key ? { key } : {}), ...(model ? { model } : {}) });
  if (r.error) return hint(r.error); $('cbk').value = ''; await brainUi(); await 0; $('cbm').innerHTML = r.models.map(m => `<option>${esc(m)}</option>`).join(''); $('cbm').value = r.model; $('cbmr').hidden = false; hint('Connected. Her online brain is on.');
}
$('cbg').onclick = () => connect(); $('cbm').onchange = () => connect($('cbm').value);
$('cbo').onclick = async () => { await api('brain', { mode: 'local' }); await brainBox(); };
$('cbd').onclick = async () => { await api('connect', { id: $('cbs').value, key: '' }); await brainBox(); };
$('cbx').onclick = () => openBox('cb', false);
