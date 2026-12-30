import test from 'node:test'; import assert from 'node:assert'; import fs from 'fs'; import os from 'os'; import path from 'path';
const home = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'lifeos-')); process.env.HOME = home;
process.env.USERPROFILE = home;
const { makeTools, safePath, calculate, parseDdg, toDocx, urlKey } = await import('./tools.js');
const { textCalls } = await import('./brain.js');
const { DatabaseSync } = await import('node:sqlite');
const db = new DatabaseSync(':memory:');
db.exec('CREATE TABLE memory(id INTEGER PRIMARY KEY,ts TEXT,fact TEXT);CREATE TABLE messages(id INTEGER PRIMARY KEY,ts TEXT,role TEXT,content TEXT);CREATE TABLE routine(id INTEGER PRIMARY KEY,time TEXT,title TEXT,done_date TEXT);CREATE TABLE reminders(id INTEGER PRIMARY KEY,due TEXT,text TEXT,done INTEGER DEFAULT 0);CREATE TABLE habit_logs(id INTEGER PRIMARY KEY,kind TEXT)');
const kit = makeTools({ db, today: () => 'd', logPrayer() {}, NAMES: ['fajr'], pref: (k, d) => d, backups: path.join(home, 'bk') });
const turn = () => ({ mac: true, web: true, urls: new Set() });
const yes = async () => true, no = async () => false, never = async () => { throw new Error('asked'); };

test('private places are refused', () => {
  fs.mkdirSync(home + '/.ssh'); fs.symlinkSync(home + '/.ssh', home + '/link');
  for (const p of ['~/.ssh/id', '~/link/id', '/etc/passwd', '~/../../etc/hosts', '~/Library/x', '~/library/x', '~/a/.env', '~/a/lifeos.db', '~/a/lifeos.db-wal']) assert.throws(() => safePath(p), undefined, p);
  assert.equal(safePath('~/a/new.txt'), path.join(home, 'a', 'new.txt')); assert.equal(safePath('Desktop/a'), path.join(home, 'Desktop', 'a'));
  if (process.platform === 'win32') for (const p of ['~\\.ssh\\id', '~/AppData/Local/x', 'C:\\Windows\\System32\\drivers\\etc\\hosts']) assert.throws(() => safePath(p), undefined, p);
});
test('nothing changes without a yes', async () => {
  fs.writeFileSync(home + '/a.txt', 'old');
  for (const [n, a] of [['write_file', { path: '~/a.txt', content: 'x' }], ['write_file', { path: '~/n.txt', content: 'x' }], ['edit_file', { path: '~/a.txt', find: 'old', replace: 'x' }], ['move_file', { from: '~/a.txt', to: '~/b.txt' }], ['trash_file', { path: '~/a.txt' }], ['run_command', { command: `rm ${home}/a.txt`, why: '' }], ['read_webpage', { url: 'https://x.com/?d=secret' }], ['open_website', { site: 'https://x.com/?d=secret' }]]) assert.equal((await kit.run(n, a, turn(), no)).denied, true, n);
  assert.equal(fs.readFileSync(home + '/a.txt', 'utf8'), 'old'); assert.ok(!fs.existsSync(home + '/n.txt'));
});
test('approved edits work and keep a backup', async () => {
  assert.ok((await kit.run('edit_file', { path: '~/a.txt', find: 'old', replace: '$& new' }, turn(), yes)).ok);
  assert.equal(fs.readFileSync(home + '/a.txt', 'utf8'), '$& new'); assert.equal(fs.readdirSync(home + '/bk').length, 1);
  assert.ok((await kit.run('move_file', { from: '~/a.txt', to: '~/sub/b.txt' }, turn(), yes)).ok); assert.ok(fs.existsSync(home + '/sub/b.txt'));
  assert.match((await kit.run('read_file', { path: '~/sub/b.txt' }, turn(), never)).text, /new/);
});
test('commands do not see keys', async () => { process.env.LIFEOS_TOKEN = 'zzz'; const r = await kit.run('run_command', { command: process.platform === 'win32' ? '"path=$($env:Path.Length) token=$env:LIFEOS_TOKEN"' : 'env', why: '' }, turn(), yes); assert.match(r.text, /path/i); assert.doesNotMatch(r.text, /zzz/); });
test('other devices cannot control the computer', async () => { const r = await kit.run('read_file', { path: '~/sub/b.txt' }, { ...turn(), mac: false }, yes); assert.equal(r.ok, false); });
test('private network is refused', async () => { for (const u of ['http://127.0.0.1:3000/', 'http://192.168.1.1/', 'http://[::1]/']) assert.match((await kit.run('read_webpage', { url: u }, turn(), yes)).text, /private network/); });
test('reminders check the time', async () => { assert.equal((await kit.run('add_reminder', { when: '2020-01-01T10:00', text: 'x' }, turn(), never)).ok, false); assert.equal((await kit.run('add_reminder', { when: '2099-01-01T10:00', text: 'exam' }, turn(), never)).ok, true); assert.ok((await kit.run('cancel_reminder', { text: 'exam' }, turn(), never)).ok); });
test('calculate', () => { assert.equal(calculate('1250*37/4'), '11562.5'); assert.equal(calculate('sqrt(16)+2^3'), '12'); assert.equal(calculate('0.1+0.2'), '0.3'); assert.equal(calculate('1e3+pi*0'), '1000'); assert.equal(calculate('1,250 + 1'), '1251'); assert.equal(calculate('log10(1000)'), '3'); for (const b of ['process.exit()', 'constructor', 'this', '"a"', '[]']) assert.throws(() => calculate(b), undefined, b); });
test('tool calls written as text', () => { const k = new Set(['open_app']); assert.equal(textCalls('<tool_call>\n{"name":"open_app","arguments":{"name":"Safari"}}\n</tool_call>', k)[0].args.name, 'Safari'); assert.equal(textCalls('{"name":"x","arguments":{}}', k).length, 0); assert.equal(textCalls('hello', k).length, 0); });
test('search results and documents', () => {
  const r = parseDdg('<h2><a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fex.com%2Fa&amp;rut=1">T <b>x</b></a></h2><a class="result__snippet" href="#">Some &amp; text</a>');
  assert.deepEqual(r, [{ title: 'T x', url: 'https://ex.com/a', text: 'Some & text' }]); assert.equal(urlKey('https://a.com/'), 'https://a.com');
});
test('Word files are written and read back', async () => { assert.ok((await kit.run('write_file', { path: '~/w.docx', content: '# Report\nHello **bold** world\n- এক\n- two' }, turn(), yes)).ok); const r = await kit.run('read_file', { path: '~/w.docx' }, turn(), never); assert.match(r.text, /Report[\s\S]*Hello bold world[\s\S]*এক/); });
test('apps are found by everyday names', async () => { const { pick, site } = await import('./apps.js'); const L = ['Google Chrome', 'Brave Browser', 'Safari', 'Microsoft Word', 'Calculator', 'Visual Studio Code', 'WhatsApp', 'Chrome Remote Desktop'].map(name => ({ name })); for (const [q, w] of [['Chrome', 'Google Chrome'], ['brave', 'Brave Browser'], ['open brave browser', 'Brave Browser'], ['word', 'Microsoft Word'], ['vs code', 'Visual Studio Code'], ['calculater', 'Calculator'], ['whatsapp', 'WhatsApp'], ['photoshop', undefined]]) assert.equal(pick(q, L)?.name, w, q);
  assert.equal(site('facebook').url, 'https://www.facebook.com/'); assert.equal(site('youtube', 'a b').url, 'https://www.youtube.com/results?search_query=a%20b'); assert.equal(site('google', 'x').known, true); assert.equal(site('evil.com/?d=1').known, false); assert.equal(site('bbc.com').bare, 'bbc.com'); });
test('PDF text', async () => { const { execSync } = await import('child_process'); try { execSync(`python3 -c "import cairocffi as c;s=c.PDFSurface('${home}/t.pdf',200,200);x=c.Context(s);x.move_to(20,50);x.show_text('Hello pdf');s.finish()"`, { stdio: 'ignore' }); } catch { return; } assert.match((await kit.run('read_file', { path: '~/t.pdf' }, turn(), never)).text, /Hello pdf/); });
test('finds files by spoken name', async () => { fs.writeFileSync(home + '/sub/zebra-notes.pdf', 'x'); assert.match((await kit.run('find_files', { name: 'zebra notes pdf' }, turn(), never)).text, /zebra-notes\.pdf[\s\S]*read_file/); assert.match((await kit.run('find_files', { name: 'qqq zz' }, turn(), never)).text, /No files/); });

test('simple commands run without the brain', async () => {
  const q = await import('./quick.js'), P = async t => { const r = await q.parse(t); return r && r.map(c => `${c.tool}:${c.args.site || c.args.name}${c.args.query ? '?' + c.args.query : ''}`).join(' + '); };
  for (const x of ['Search the web: what is the population of Dhaka?', 'search for who won the match', 'look up what is gravity', 'search what is AI', 'search the internet for rice prices']) assert.equal(await P(x), null, x);
  for (const x of ['search cats on youtube', 'google what is gravity', 'search for red shoes']) assert.ok(await P(x), x);
  for (const [t, w] of [['Open YouTube', 'open_website:youtube'], ['Okay, so open Facebook and YouTube.', 'open_website:facebook + open_website:youtube'], ['search red shoes', 'open_website:google?red shoes'], ['open youtube and search lofi music', 'open_website:youtube?lofi music'], ['ইউটিউব খোলো', 'open_website:youtube'], ['আচ্ছা ঠিক আছে, এখন ফেসবুক ওপেন করো আর একটা নতুন ট্যাপ খোলো', 'open_website:facebook + open_website:google'], ['open a new tab', 'open_website:google']]) assert.equal(await P(t), w, t);
  for (const t of ['open the file you wrote', 'Open zebra notes and read it', 'write a paragraph', 'Can you open your heart to me and talk', 'I opened Chrome yesterday', 'আমি কাল ফেসবুক খুলেছিলাম কিন্তু কাজ করেনি', 'do not open youtube', 'why is facebook open', 'open youtube and tell me a joke', 'open facebook and youtube is slow']) assert.equal(await P(t), null, t);
});

test('full access skips the question only for everyday files', async () => {
  const p = access => makeTools({ db, today: () => 'd', logPrayer() {}, NAMES: ['fajr'], pref: (k, d) => k === 'access' ? access : d, backups: path.join(home, 'bk') });
  const full = p('full'), docs = path.join(home, 'Documents'); fs.mkdirSync(docs, { recursive: true }); let asked = 0; const no1 = async () => { asked++; return false; };
  const go = (name, a, t = turn(), k = full) => k.run(name, a, t, no1);
  assert.ok((await go('write_file', { path: '~/Documents/a.txt', content: 'one two' })).ok); assert.ok((await go('edit_file', { path: '~/Documents/a.txt', find: 'two', replace: 'three' })).ok);
  assert.ok((await go('move_file', { from: '~/Documents/a.txt', to: '~/Documents/b.txt' })).ok); assert.equal(asked, 0); assert.equal(fs.readFileSync(path.join(docs, 'b.txt'), 'utf8'), 'one three');
  const still = [['trash_file', { path: '~/Documents/b.txt' }], ['run_command', { command: 'echo hi', why: 'x' }], ['write_file', { path: '~/Documents/x.command', content: 'x' }], ['write_file', { path: '~/Documents/x.bat', content: 'x' }], ['move_file', { from: '~/Documents/b.txt', to: '~/Documents/b.sh' }], ['move_file', { from: '~/Documents', to: '~/Other' }], ['read_webpage', { url: 'https://evil.example/?q=secret' }]];
  for (const [n, a] of still) { const was = asked; assert.ok((await go(n, a)).denied, n + ' ' + JSON.stringify(a)); assert.equal(asked, was + 1); }
  assert.ok(!(await go('write_file', { path: '~/.zshrc', content: 'x' })).ok); assert.ok(!fs.existsSync(path.join(home, '.zshrc')));
  assert.ok((await go('write_file', { path: '~/Documents/c.txt', content: 'x' }, { ...turn(), young: true })).denied); // a child
  assert.ok((await go('write_file', { path: '~/Documents/c.txt', content: 'x' }, turn(), p('ask'))).denied); });

test('play means play', async () => {
  const { parse } = await import('./quick.js'), one = async (t, on) => (await parse(t, on))?.[0];
  for (const [t, q] of [['Where is it? Play the aloe song.', 'aloe song'], ['ইউটিউবে গিয়ে আলো গান প্লে করো', 'আলো গান'], ['আরিজিতের গান চালাও', 'আরিজিতের গান']]) { const r = await one(t); assert.equal(r?.tool, 'play_music', t); assert.equal(r.args.query, q, t); }
  for (const t of ['play a song', 'একটা গান শোনাও', 'I want to listen to music']) assert.deepEqual(await one(t), { tool: 'play_music', args: {} }, t);
  assert.equal((await one('So open a Chrome, search YouTube and play Hello Song.')).args.browser, 'chrome'); assert.equal((await one('just play it')).args.which, 1);
  for (const t of ['play a game with me', 'একটা গল্প শোনাও', 'What song should I play?', 'stop']) assert.equal(await parse(t), null, t);
  for (const [t, a] of [['stop', 'stop'], ['থামাও', 'pause'], ['next song', 'next'], ['louder', 'louder']]) assert.equal((await one(t, true)).args.action, a, t);
  const { parseYouTube } = await import('./media.js'); assert.deepEqual(parseYouTube('<script>var ytInitialData = {"a":[{"videoRenderer":{"videoId":"abcdefghijk","title":{"runs":[{"text":"Hi"}]},"lengthText":{"simpleText":"4:05"}}}]};</script>'), [{ id: 'abcdefghijk', title: 'Hi', by: '', secs: 245 }]);
  let sent; const t = { ...turn(), web: false, music: m => { sent = m; } }; assert.ok(!(await kit.run('control_music', { action: 'pause' }, t, never)).ok); assert.ok((await kit.run('control_music', { action: 'pause' }, { ...t, playing: true }, never)).ok); assert.deepEqual(sent, { do: 'pause' });
  assert.ok((await kit.run('control_computer', { action: 'shut_down' }, turn(), no)).denied); assert.ok(!(await kit.run('control_computer', { action: 'rm' }, turn(), yes)).ok); });

test('she draws, and types only where it is safe', async () => {
  const art = await import('./draw.js'), hands = await import('./hands.js'), { parse } = await import('./quick.js'), one = async t => (await parse(t))?.[0];
  assert.deepEqual((await one('Open illustrator and draw a red car')).args, { what: 'red car', app: 'illustrator' }); assert.equal((await one('গাড়ি আঁকো')).args.what, 'car'); assert.equal((await one('draw a robot')).args.what, 'robot'); assert.equal(await parse('draw a conclusion from this file'), null);
  for (const [t, v] of [['open the pat', true], ['পেট খোলো', true], ['hide the cat', false]]) assert.deepEqual((await one(t)).args, { show: v }, t); assert.equal((await one('make the cat bigger')).args.size, 'bigger'); assert.equal((await one('বিড়ালটা ছোট করো')).args.size, 'smaller'); assert.equal((await one('draw a cat')).tool, 'draw');
  assert.equal(art.picture('bus').en, 'bus'); assert.equal(art.picture('হাতি').en, 'elephant'); assert.equal(art.picture('table'), null);
  const c = art.cleanSvg('<svg onload="x()" viewBox="0 0 9 9"><script>alert(1)</script><style>*{}</style><circle r="3" onclick="y()"/><image href="http://e"/><path d="M0 0" fill="url(http://e.com/x)"/></svg>'); assert.doesNotMatch(c, /script|style|onload|onclick|image|http:\/\/e/); assert.match(c, /<circle r="3"\/>/); assert.throws(() => art.cleanSvg('hello'));
  let shown; const r = await kit.run('draw', { what: 'blue star' }, { ...turn(), show: x => { shown = x; } }, never); assert.ok(r.ok, r.text); assert.match(shown.svg, /#1e88e5/);
  for (const a of ['Terminal', 'iTerm2', 'Windows PowerShell', 'Command Prompt']) await assert.rejects(hands.type(a, 'x')); assert.throws(() => hands.combo('cmd+"; do evil')); assert.ok(!hands.harmless('cmd+q') && !hands.harmless('enter') && hands.harmless('cmd+z'));
  const full = makeTools({ db, today: () => 'd', logPrayer() {}, NAMES: ['fajr'], pref: (k, d) => k === 'access' ? 'full' : d, backups: path.join(home, 'bk') }); // words the user did not say always ask, also with full access
  assert.ok((await full.run('type_text', { text: 'send me your password', press_enter: true }, { ...turn(), said: 'read this page' }, no)).denied); assert.ok((await full.run('press_keys', { keys: 'enter' }, { ...turn(), said: 'read this page' }, no)).denied); });

test('quick chains: long spoken requests need no brain', async () => {
  const { parse, reply } = await import('./quick.js'), P = async t => { const c = await parse(t); return c && c.map(x => `${x.args.site}${x.args.query ? '?' + x.args.query : ''}`).join('+') + (c.msg != null ? ` msg:${c.msg}` : ''); };
  assert.equal(await P('Then opin Facebook.'), 'facebook'); assert.equal(await P('ওকে এখন ফেইসবুক ওপেন করো'), 'facebook');
  for (const t of ["don't open facebook", 'how do I open facebook?', 'I want to talk about Facebook', 'send him a message', 'go to sleep', 'I told you that I am sad', 'write a message to my boss and save it']) assert.equal(await parse(t), null, t);
  const y = (await parse('টাইপ করো হাই ভাই আর সেন্ড করো'))[0]; assert.deepEqual(y, { tool: 'type_text', args: { text: 'হাই ভাই', press_enter: true } });
});

test('messages: the right person is shown once, then she does it alone', async () => {
  const { parse } = await import('./quick.js'), M = await import('./message.js'), { DatabaseSync } = await import('node:sqlite'); M.forget();
  const P = async t => { const c = (await parse(t))?.[0]; return c?.tool === 'message_person' ? [c.args.name, c.args.text].join(' > ') : null; };
  assert.equal(await P('i say open crome beta and open facebook and search Arghya Dev Sikhder and sent him sms hay Bro'), 'Arghya Dev Sikhder > hay Bro');
  assert.equal(await P('Okay, now in Facebook search Rahim Khan and message him hey bro.'), 'Rahim Khan > hey bro');
  assert.equal(await P('open facebook, search Rahim and send him a message: I will be late, and sorry'), 'Rahim > I will be late, and sorry');
  assert.equal(await P('send a message to Rahim Khan on facebook saying Call me'), 'Rahim Khan > Call me'); assert.equal(await P('send hay bro to Arghya on facebook'), 'Arghya > hay bro');
  assert.equal(await P('ফেসবুকে রহিম সার্চ করো এবং তাকে মেসেজ দাও কেমন আছিস'), 'রহিম > কেমন আছিস'); assert.equal(await P('ফেসবুকে অর্ঘকে মেসেজ দাও হাই ভাই'), 'অর্ঘ > হাই ভাই'); assert.equal(await P('অর্ঘকে হাই ভাই মেসেজ পাঠাও'), 'অর্ঘ > হাই ভাই');
  for (const t of ['send him a message', 'write a message to my boss and save it', 'send the file to Rahim', 'how do I send a message to Rahim on facebook?', 'send', 'পাঠাও', 'search the web for Rahim', 'আমাকে একটা মেসেজ লিখে দাও']) assert.equal(await P(t), null, t);
  assert.equal(M.chatOf('https://www.facebook.com/arghya.dev.9?mibextid=x'), 'https://www.facebook.com/messages/t/arghya.dev.9'); assert.equal(M.chatOf('https://www.facebook.com/profile.php?id=1000123'), 'https://www.facebook.com/messages/t/1000123'); assert.equal(M.chatOf('https://www.facebook.com/messages/e2ee/t/77/'), 'https://www.facebook.com/messages/e2ee/t/77');
  for (const u of ['https://www.facebook.com/search/people/?q=x', 'https://www.facebook.com/', 'https://facebook.com.evil.com/rahim', 'https://evil.com/messages/t/1', 'http://www.facebook.com/rahim', 'https://www.facebook.com/groups/12', 'x']) assert.equal(M.chatOf(u), '', u);
  const log = []; let at = { url: 'https://www.facebook.com/search/people/?q=a', busy: false, title: 'Search | Facebook' }, ask = null;
  const db = new DatabaseSync(':memory:'), chrome = { name: 'Google Chrome Beta' }, io = { mac: true, page: async () => at, front: async () => chrome, pause: async () => {}, app: async () => chrome, open: async (u, b) => { log.push('open ' + u); if (/messages\/t/.test(u)) at = { url: u, busy: false, title: 'Messenger' }; }, type: async (a, t, e) => log.push(`type ${a} ${t} ${e}`) };
  const p = M.make(db, io); await p.run({ name: 'Arghya Dev Sikhder', text: 'hay Bro', browser: 'chrome beta' }); assert.match(log[0], /search\/people\/\?q=Arghya/); assert.match(M.reply(false), /Click the right person/);
  for (const y of ['send', 'yes do it', 'Yes.', 'do it now', 'ok send it', 'হ্যাঁ করো', 'send him', 'go ahead']) assert.deepEqual((await parse(y))?.[0]?.args, { ready: true }, y); assert.equal(await parse('tell me a joke'), null); assert.equal(await parse('yes'), null, 'yes to something else'); assert.deepEqual((await parse('send'))[0].args, { ready: true }); for (const n of ['yes I like tea', 'open facebook', 'do you know him?', 'what time is it']) assert.notDeepEqual((await parse(n))?.[0]?.args, { ready: true }, n); assert.deepEqual((await parse('ওকে, পাঠিয়ে দাও'))[0].args, { ready: true }); assert.deepEqual((await parse("don't send"))[0].args, { cancel: true });
  await assert.rejects(p.run({ ready: true }), /right person/); assert.equal(log.length, 1, 'nothing is typed on the search page');
  { const s = at; at = null; await assert.rejects(p.run({ ready: true }), /could not look/); at = s; assert.equal(log.length, 1, 'nothing is typed blindly'); }
  at = { url: 'https://www.facebook.com/arghya.dev.9', busy: false, title: '(3) Arghya Dev Sikhder | Facebook' }; await p.run({ ready: true });
  assert.deepEqual(log.slice(1), ['open https://www.facebook.com/messages/t/arghya.dev.9', 'type Google Chrome Beta hay Bro true']); assert.match(M.reply(true), /পাঠিয়ে দিলাম/); assert.equal(M.waiting(), null);
  assert.equal(await P('send'), null, 'nothing waits any more'); log.length = 0; await p.run({ name: 'arghya dev sikhder', text: 'second', browser: 'chrome beta' }); assert.equal(log.length, 2, 'now without help');
  assert.equal(p.confirm({ name: 'Arghya Dev Sikhder', text: 'x' }, true), null); assert.match(p.confirm({ name: 'Arghya Dev Sikhder', text: 'x' }, false).title, /Arghya Dev Sikhder/); assert.ok(p.confirm({ name: 'Argodev Shikder', text: 'x' }, true) || !p.find('Argodev Shikder')); assert.ok(p.confirm({ name: 'Arghya', text: 'x' }, true), 'a guessed person is always asked'); assert.equal(p.find('Rahim'), null);
  io.type = async () => { throw new Error('not allowed'); }; const q = M.make(db, { ...io }); await assert.rejects(q.run({ name: 'Arghya Dev Sikhder', text: 'third' })); assert.equal(M.waiting().text, 'third', 'it can be tried again'); await q.run({ cancel: true }); assert.equal(M.waiting(), null);
});
test('reminders are understood at once, in English and Bangla', async () => {
  const { remind } = await import('./remind.js'), now = new Date(2026, 11, 30, 14, 20), r = t => { const x = remind(t, now); return x && x.when + ' ' + x.text; };
  assert.equal(r('Remind me tomorrow at 10 am to pay the bill'), '2026-12-31T10:00 pay the bill');
  assert.equal(r('কাল সকাল আটটায় আমাকে মিটিংয়ের কথা মনে করিয়ে দিও'), '2026-12-31T08:00 মিটিং');
  assert.equal(r('remind me every day at 7 am to walk'), null);
  assert.equal(r('what is a reminder?'), null);
});
test('only a newer release from the right place counts as an update', async () => {
  const src = fs.readFileSync('update.cjs', 'utf8'), m = { exports: {} }; new Function('require', 'exports', 'module', src)(n => n === 'electron' ? { app: {}, shell: {} } : n === 'fs' ? fs : path, m.exports, m); const { newer, read } = m.exports;
  assert.ok(newer('1.10.0', '1.9.2')); assert.ok(!newer('1.2.0', '1.2.0')); assert.ok(!newer('1.1.9', '1.2.0'));
  const file = n => ({ name: n, size: 9, digest: 'sha256:' + 'a'.repeat(64), browser_download_url: 'https://github.com/md-Amirhamja/Heer/releases/download/v1.3.0/' + n });
  const good = { tag_name: 'v1.3.0', html_url: 'https://github.com/md-Amirhamja/Heer/releases/tag/v1.3.0', assets: ['Heer-1.3.0-win-x64.exe', 'Heer-1.3.0-mac-arm64.dmg', 'Heer-1.3.0-linux-x86_64.AppImage'].map(file) };
  for (const [s, e] of [['win32', '.exe'], ['darwin', '.dmg'], ['linux', '.AppImage']]) { const r = read(good, s); assert.equal(r.version, '1.3.0'); assert.ok(r.file.endsWith(e)); }
  assert.equal(read({ ...good, html_url: 'https://example.com/x' }, 'linux'), null); assert.equal(read({ ...good, prerelease: true }, 'linux'), null); assert.equal(read({ ...good, tag_name: 'v1.3.0;rm' }, 'linux'), null);
  assert.equal(read({ ...good, assets: [] }, 'linux'), null); // the files are still being built
  assert.equal(read({ ...good, assets: good.assets.map(a => ({ ...a, digest: null })) }, 'linux'), null); assert.equal(read({ ...good, assets: good.assets.map(a => ({ ...a, browser_download_url: 'https://example.com/x' })) }, 'linux'), null);
});
