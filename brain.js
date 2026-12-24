// Talks to the model: Ollama on this computer, or (only if the owner turns it on) an online model.
import OpenAI from 'openai';
import os from 'os';

const E = process.env;
const realKey = k => !!k && k.length > 20 && !k.includes('...');
const isOllamaUrl = u => /\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?/.test(u || '');
export const OLLAMA = (isOllamaUrl(E.LLM_BASE_URL) ? new URL(E.LLM_BASE_URL).origin : 'http://127.0.0.1:11434').replace('localhost', '127.0.0.1');

// Online brains the owner can add. Any service that speaks the same language as OpenAI's works.
export const PROVIDERS = {
  claude: { name: 'Claude', env: 'ANTHROPIC_API_KEY', url: 'https://api.anthropic.com/v1/', best: [/^claude-sonnet-5-6/, /^claude-sonnet/, /^claude/], start: 'claude-sonnet-5-6', keys: 'https://platform.claude.com/settings/keys' },
  gemini: { name: 'Gemini', env: 'GEMINI_API_KEY', url: 'https://generativelanguage.googleapis.com/v1beta/openai/', best: [/^gemini-[\d.]+-flash$/, /^gemini-[\d.]+-flash/, /^gemini-[\d.]+-pro/], start: 'gemini-3.8-flash', keys: 'https://aistudio.google.com/apikey' },
  openai: { name: 'OpenAI', env: 'OPENAI_API_KEY', url: 'https://api.openai.com/v1/', best: [/^gpt-[\d.]+-mini$/, /^gpt-[\d.]+$/, /^gpt-/], start: 'gpt-4.1-mini', keys: 'https://platform.openai.com/api-keys' },
};
export function cloud() {
  const id = PROVIDERS[E.CLOUD] && realKey(E[PROVIDERS[E.CLOUD].env]) ? E.CLOUD : Object.keys(PROVIDERS).find(k => realKey(E[PROVIDERS[k].env])); if (!id) return null;
  const p = PROVIDERS[id]; return { id, name: p.name, key: E[p.env], url: p.url, model: E.CLOUD_MODEL || p.start };
}
/** Checks a key by asking which models it may use. Newest first. */
export async function cloudModels(id, key) {
  const p = PROVIDERS[id]; if (!p) throw new Error('Unknown service.');
  const list = []; for await (const m of new OpenAI({ apiKey: key, baseURL: p.url, timeout: 20000, maxRetries: 0 }).models.list()) list.push(m.id.replace(/^models\//, ''));
  const ver = s => +(/(\d+(?:\.\d+)?)/.exec(s)?.[1] || 0), ok = list.filter(m => p.best.some(r => r.test(m)) && !/image|audio|tts|realtime|embed|transcribe|search|live/i.test(m)), rank = m => p.best.findIndex(r => r.test(m));
  return ok.sort((a, b) => rank(a) - rank(b) || ver(b) - ver(a) || b.localeCompare(a)).slice(0, 25);
}
export const defaultBrain = 'local';
const NUM_CTX = +E.NUM_CTX || (os.totalmem() > 12e9 ? 16384 : 8192);

const oj = async (p, body, signal) => {
  let r;
  try { r = await fetch(OLLAMA + p, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), signal }); }
  catch (e) { if (signal?.aborted) throw e; throw new Error('My offline brain is not running. Press Set up and I will show you what is missing.'); }
  if (!r.ok) { const t = await r.text(); let m = t; try { m = JSON.parse(t).error || t; } catch {} throw new Error('Offline brain: ' + m); }
  return r;
};
const caps = new Map();
async function abilities(model) {
  if (!caps.has(model)) caps.set(model, (await (await oj('/api/show', { model })).json()).capabilities || []);
  return caps.get(model);
}
export async function localModel() {
  const names = (await (await oj('/api/tags')).json()).models.map(m => m.name);
  const want = E.LOCAL_MODEL || (isOllamaUrl(E.LLM_BASE_URL) && E.OPENAI_MODEL) || '';
  const hit = names.find(n => n === want || n === want + ':latest');
  if (hit) return hit;
  for (const n of names) if ((await abilities(n)).includes('tools')) return n;
  throw new Error('My offline brain is not downloaded yet. Press Set up.');
}
export const hasModel = async m => (await (await oj('/api/tags')).json()).models.some(x => x.name === m || x.name === m + ':latest');

// Small models sometimes write a tool call as plain text. Recognise it instead of showing it.
export function textCalls(text, known) {
  const raw = [...text.matchAll(/<tool_call>\s*([\s\S]*?)\s*(?:<\/tool_call>|$)/g)].map(m => m[1]);
  if (!raw.length) raw.push(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  const out = [];
  for (const r of raw) try {
    const j = JSON.parse(r), args = j.arguments ?? j.parameters;
    if (known.has(j.name) && args && typeof args === 'object') out.push({ name: j.name, args });
  } catch {}
  return out;
}

// Messages use one internal shape: {role, content, calls?:[{id,name,args}], id?, name?}
async function* localStream({ model, messages, tools, think, signal, onStats }) {
  const can = await abilities(model);
  const body = {
    model, stream: true, keep_alive: '12h', options: { num_ctx: NUM_CTX, temperature: 0.4 },
    messages: messages.map(m => m.calls ? { role: 'assistant', content: m.content || '', tool_calls: m.calls.map(c => ({ function: { name: c.name, arguments: c.args } })) }
      : m.role === 'tool' ? { role: 'tool', tool_name: m.name, content: m.content } : { role: m.role, content: m.content }),
  };
  if (can.includes('thinking')) body.think = !!think;
  if (tools?.length) { if (!can.includes('tools')) throw new Error(`${model} cannot use tools. Set LOCAL_MODEL to one that can, such as gemma4:e4b-it-qat.`); body.tools = tools; }
  const r = await oj('/api/chat', body, signal);
  let buf = ''; const dec = new TextDecoder();
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true }); let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1); if (!line.trim()) continue;
      const j = JSON.parse(line); if (j.error) throw new Error('Offline brain: ' + j.error);
      if (j.done) onStats?.({ model, load: Math.round((j.load_duration || 0) / 1e6), read: j.prompt_eval_count, readMs: Math.round((j.prompt_eval_duration || 0) / 1e6), wrote: j.eval_count, writeMs: Math.round((j.eval_duration || 0) / 1e6) });
      if (j.message?.thinking) yield { thinking: true };
      if (j.message?.content) yield { text: j.message.content };
      for (const c of j.message?.tool_calls || []) yield { call: { name: c.function.name, args: c.function.arguments || {} } };
    }
  }
}
let client, clientFor;
async function* cloudStream({ messages, tools, signal }) {
  const c = cloud(); if (clientFor !== c.id + c.key) { client = new OpenAI({ apiKey: c.key, baseURL: c.url, maxRetries: 1, timeout: 90000 }); clientFor = c.id + c.key; }
  const st = await client.chat.completions.create({
    model: c.model, stream: true, tools: tools?.length ? tools : undefined,
    messages: messages.map(m => m.calls ? { role: 'assistant', content: m.content || null, tool_calls: m.calls.map(c => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args) } })) }
      : m.role === 'tool' ? { role: 'tool', tool_call_id: m.id, content: m.content } : { role: m.role, content: m.content }),
  }, { signal });
  const calls = {};
  for await (const ch of st) {
    const d = ch.choices[0]?.delta || {};
    if (d.content) yield { text: d.content };
    for (const tc of d.tool_calls || []) { const c = (calls[tc.index] ??= { id: '', name: '', a: '' }); if (tc.id) c.id = tc.id; if (tc.function?.name) c.name += tc.function.name; c.a += tc.function?.arguments || ''; }
  }
  for (const c of Object.values(calls)) { let args; try { args = JSON.parse(c.a || '{}'); } catch { args = null; } yield { call: { id: c.id, name: c.name, args } }; }
}

let seq = 0;
/** One model turn. Returns {content, calls}. onText receives only text meant for the user. */
export async function ask({ brain, onText, onThinking, known = new Set(), stopAtText, ...o }) {
  const ac = new AbortController();
  const signal = o.signal ? AbortSignal.any([o.signal, ac.signal]) : ac.signal;
  let content = '', sent = 0; const calls = [];
  const held = () => /^\s*(\{|<tool|<$|```(json)?\s*\{|`{1,3}$)/.test(content); // may be a tool call written as text
  try {
    for await (const ev of (brain === 'cloud' ? cloudStream : localStream)({ ...o, signal })) {
      if (ev.thinking) onThinking?.();
      if (ev.call) calls.push(ev.call);
      if (ev.text) {
        content += ev.text;
        if (!held() && content.trim()) {
          if (stopAtText && !calls.length) { ac.abort(); break; }
          onText?.(content.slice(sent)); sent = content.length;
        }
      }
    }
  } catch (e) { if (!(ac.signal.aborted && !o.signal?.aborted)) throw e; }
  if (!calls.length && held()) { const t = textCalls(content, known); if (t.length) { calls.push(...t); content = ''; } }
  if (content.length > sent && !stopAtText) onText?.(content.slice(sent));
  for (const c of calls) c.id ||= 'call_' + ++seq;
  return { content, calls };
}
