// Where things live. The app itself is replaced on every update; everything personal is kept in HOME.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');
const APP = __dirname;
const HOME = process.env.HEER_HOME || APP;
fs.mkdirSync(HOME, { recursive: true });
const envFile = path.join(HOME, '.env');
if (!fs.existsSync(envFile)) {
  fs.writeFileSync(envFile, fs.readFileSync(path.join(APP, '.env.example'), 'utf8').replace(/^HEER_TOKEN=.*$/m, 'HEER_TOKEN=' + crypto.randomBytes(24).toString('hex')), { mode: 0o600 });
}
require('dotenv').config({ path: envFile, quiet: true });
process.env.HEER_TOKEN ||= process.env.LIFEOS_TOKEN || ''; // name used by the first version
if (process.env.HEER_TOKEN.length < 12) { process.env.HEER_TOKEN = crypto.randomBytes(24).toString('hex'); fs.appendFileSync(envFile, `\nHEER_TOKEN=${process.env.HEER_TOKEN}\n`); }
/** Change one setting in .env (empty value removes it). */
function setEnv(k, v) {
  const L = fs.readFileSync(envFile, 'utf8').split(/\r?\n/).filter(l => !l.startsWith(k + '=')); while (L.length && !L.at(-1).trim()) L.pop();
  v = String(v ?? '').replace(/[\r\n]/g, '').trim(); if (v) { L.push(`${k}=${v}`); process.env[k] = v; } else delete process.env[k];
  fs.writeFileSync(envFile, L.join('\n') + '\n', { mode: 0o600 });
}
const old = path.join(HOME, 'lifeos.db');
const DB = process.env.DB_PATH || (fs.existsSync(old) ? old : path.join(HOME, 'heer.db'));
const win = process.platform === 'win32', mac = process.platform === 'darwin';
const ollama = () => (win ? [path.join(process.env.LOCALAPPDATA || '', 'Programs/Ollama/ollama.exe'), path.join(process.env.ProgramFiles || '', 'Ollama/ollama.exe')] : ['/opt/homebrew/bin/ollama', '/usr/local/bin/ollama', '/usr/bin/ollama', path.join(os.homedir(), '.local/bin/ollama'), '/Applications/Ollama.app/Contents/Resources/ollama']).find(f => fs.existsSync(f));
module.exports = { APP, HOME, DB, setEnv, ollama, win, mac };
