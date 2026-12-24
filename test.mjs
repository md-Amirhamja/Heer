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
