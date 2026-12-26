// AI services that speak the Chat Completions format: Gemini, DeepSeek, OpenAI, OpenRouter, or any address the person types.
const data = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
export const imagePart = async blob => ({ type: 'image_url', image_url: { url: await data(blob) } });
export class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }
async function call(p, path, init = {}) {
  let r; try { r = await fetch(p.url.replace(/\/+$/, '') + path, { ...init, headers: { Authorization: 'Bearer ' + p.key, ...(init.body && { 'Content-Type': 'application/json' }) } }); }
  catch (e) { if (e.name === 'AbortError') throw e; throw new ApiError(0, 'network'); } // offline, or the service refuses calls from a web page
  if (r.ok) return r;
  const text = await r.text().catch(() => ''); let m = text.slice(0, 300);
  try { const j = JSON.parse(text), e = (Array.isArray(j) ? j[0] : j).error; m = e?.message || (typeof e === 'string' && e) || m; } catch { /* not JSON */ }
  throw new ApiError(/api key/i.test(m) && r.status === 400 ? 401 : r.status, m || String(r.status));
}
// Checks the key without spending anything, and returns the chat models that it can use.
export async function models(p) {
  if (p.id === 'openrouter') await call(p, '/key'); // its model list is public, so it says nothing about the key
  const j = await (await call(p, '/models')).json();
  return (j.data || []).map(m => m.id.replace(/^models\//, '')).filter(id => !/embed|image|imagen|veo|lyria|tts|audio|speech|transcri|whisper|realtime|live|moderation|dall-e|sora|robotics|aqa/i.test(id)).sort();
}
// Streams one answer and returns the assistant message, kept whole because Gemini and DeepSeek need their own extra fields back.
export async function answer(p, messages, tools, signal, onText) {
  const r = await call(p, '/chat/completions', { method: 'POST', signal, body: JSON.stringify({ model: p.model, messages, tools, stream: true, ...p.extra?.(p.model) }) });
  const msg = { role: 'assistant', content: '' }, calls = [], at = new Map(); let finish = null, buf = '', last = null, reasoning = null;
  const take = line => {
    if (!line.startsWith('data:')) return; const d = line.slice(5).trim(); if (!d || d === '[DONE]') return;
    const j = JSON.parse(d); if (j.error) throw new ApiError(j.error.code || 500, j.error.message || 'stream error');
    const c = j.choices?.[0]; if (!c) return; if (c.finish_reason) finish = c.finish_reason; const x = c.delta || {};
    if (x.content) { msg.content += x.content; onText(x.content); }
    if (x.reasoning_content != null) reasoning = (reasoning || '') + x.reasoning_content;
    if (x.reasoning_details) (msg.reasoning_details ||= []).push(...x.reasoning_details);
    if (x.extra_content) msg.extra_content = x.extra_content;
    for (const t of x.tool_calls || []) {
      let k = t.index == null ? (t.id ? null : last) : at.get(t.index);
      if (!k || (t.id && k.id && t.id !== k.id) || (!t.id && t.function?.name && k.function.name)) { k = { id: '', type: 'function', function: { name: '', arguments: '' } }; calls.push(k); if (t.index != null) at.set(t.index, k); } // some services send every call as number 0
      last = k; if (t.id) k.id = t.id; if (t.function?.name) k.function.name = t.function.name; k.function.arguments += t.function?.arguments || ''; if (t.extra_content) k.extra_content = t.extra_content;
    }
  };
  const read = r.body.getReader(), dec = new TextDecoder();
  for (;;) { const { done, value } = await read.read(); buf += done ? dec.decode() : dec.decode(value, { stream: true }); const lines = buf.split(/\r?\n/); buf = done ? '' : lines.pop(); lines.forEach(take); if (done) break; }
  if (!finish) throw new ApiError(0, 'network');
  if (reasoning != null) msg.reasoning_content = reasoning;
  if (calls.length) { calls.forEach((k, i) => { k.id ||= `call_${Date.now()}_${i}`; }); msg.tool_calls = calls; }
  return { msg, finish };
}
