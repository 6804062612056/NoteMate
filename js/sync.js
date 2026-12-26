// Signing in with Google, and keeping a device's notebooks the same as the account's copy in Supabase.
// The device always writes to its own database first. This file sends the changes, fetches other devices' changes, and merges the two.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const enabled = !window.claude?.use && !!(SUPABASE_URL && SUPABASE_KEY);
export const status = { state: 'off', left: 0 }; // off, busy, ok, offline, error, signin
const BUCKET = 'notemate', ME = 'nm_account';
let client = null, local = null, hooks = null, running = null, again = false, timer = 0;

// ---------- account ----------
export function account() { if (!enabled) return null; try { return JSON.parse(localStorage[ME] || 'null'); } catch { return null; } }
async function sb() {
  if (client) return client; const { createClient } = await import('../vendor/supabase.js');
  return client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
}
// Coming back from Google the address holds a one-time code. Returns 'new' after a sign-in, or an error text.
export async function finishSignIn() {
  const q = new URLSearchParams(location.search); if (!enabled || !(q.has('code') || q.has('error'))) return null;
  let said = null;
  if (q.has('error')) said = q.get('error') === 'access_denied' ? 'ยกเลิกการล็อกอินแล้ว' : 'ล็อกอินไม่สำเร็จ ลองอีกครั้ง';
  else try {
    const { data, error } = await (await sb()).auth.getSession(), u = data?.session?.user; if (error || !u) throw error || new Error('no session');
    localStorage[ME] = JSON.stringify({ id: u.id, email: u.email || '' }); said = 'new';
  } catch (e) { console.error('sign-in', e); said = 'ล็อกอินไม่สำเร็จ ลองอีกครั้ง'; }
  history.replaceState(null, '', location.pathname); return said;
}
export async function signIn() {
  const { error } = await (await sb()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } });
  if (error) throw new Error('เปิดหน้าล็อกอินไม่สำเร็จ ลองอีกครั้ง');
}
export async function signOut(forget) {
  clearTimeout(timer); hooks = null; await running?.catch(() => {});
  try { await (await sb()).auth.signOut({ scope: 'local' }); } catch (e) { console.warn('sign-out', e); }
  delete localStorage[ME]; if (forget) await local?.destroy(); location.href = location.pathname;
}

// ---------- merging ----------
export function same(a, b) {
  if (a === b) return true; if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  const ks = new Set([...Object.keys(a), ...Object.keys(b)]); for (const k of ks) if (!same(a[k], b[k])) return false; return true;
}
const key = x => typeof x === 'string' ? x : x?.id, keyed = l => l.every(x => typeof key(x) === 'string');
function mergeList(base, mine, theirs) { // things with ids: additions of both sides stay, and so do deletions of things the other side left alone
  if (![base, mine, theirs].every(keyed)) return mine;
  const B = new Map(base.map(x => [key(x), x])), M = new Map(mine.map(x => [key(x), x])), T = new Map(theirs.map(x => [key(x), x])), ids = l => l.map(key).filter(k => B.has(k));
  const pick = k => { const b = B.get(k), m = M.get(k), t = T.get(k); if (m === undefined) return b !== undefined && same(t, b) ? undefined : t; if (t === undefined) return b !== undefined && same(m, b) ? undefined : m; return merge(b, m, t); };
  const moved = !same(ids(mine), base.map(key).filter(k => M.has(k))), [first, second] = moved ? [mine, theirs] : [theirs, mine], order = first.map(key), have = new Set(order); // keep my order only if I changed it
  second.forEach((x, i) => { const k = key(x); if (have.has(k)) return; let at = 0; for (let j = i - 1; j >= 0; j--) { const p = order.indexOf(key(second[j])); if (p >= 0) { at = p + 1; break; } } order.splice(at, 0, k); have.add(k); });
  return order.map(pick).filter(x => x !== undefined);
}
export function merge(base, mine, theirs) { // both sides changed the same thing since `base`; where they truly clash, this device wins
  if (same(mine, theirs) || same(mine, base)) return theirs; if (same(theirs, base)) return mine;
  if (mine == null || theirs == null) return mine ?? theirs; // an edit beats a deletion
  if (Array.isArray(mine) && Array.isArray(theirs)) return mergeList(Array.isArray(base) ? base : [], mine, theirs);
  if (typeof mine !== 'object' || typeof theirs !== 'object' || Array.isArray(mine) || Array.isArray(theirs)) return mine;
  const out = {}; for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) { const v = k === 'updated' ? Math.max(mine[k] || 0, theirs[k] || 0) : merge(base?.[k], mine[k], theirs[k]); if (v !== undefined && !(v === null && mine[k] === undefined && theirs[k] === undefined)) out[k] = v; }
  return out;
}

// ---------- syncing ----------
export function begin(db, h) {
  local = db; hooks = h; set('busy');
  addEventListener('online', () => now()); addEventListener('offline', () => set('offline'));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) now(); });
  setInterval(() => { if (!document.hidden) now(); }, 20000); now();
}
export const soon = () => { if (!hooks) return; clearTimeout(timer); timer = setTimeout(now, 1500); };
function set(state) { status.state = state; hooks?.status(); }
export function now() {
  if (!hooks) return Promise.resolve(status.state); clearTimeout(timer); if (running) { again = true; return running; }
  const job = () => round().then(() => set('ok'), e => { if (e.signin) return set('signin'); console.warn('sync', e); set(!navigator.onLine || /fetch|network|load failed/i.test(e.message || '') ? 'offline' : 'error'); });
  running = (async () => { do { again = false; if (navigator.locks) await navigator.locks.request('nm-sync', { ifAvailable: true }, l => l && job()); else await job(); } while (again && hooks && status.state === 'ok'); status.left = await local.count(); hooks?.status(); return status.state; })().finally(() => { running = null; });
  return running;
}
const must = r => { if (r.error) throw Object.assign(new Error(r.error.message || 'request failed'), { code: r.error.code }); return r.data; };
const clean = d => { const s = JSON.stringify(d); return s.includes('\\u0000') ? JSON.parse(s, (k, v) => typeof v === 'string' ? v.replaceAll('\u0000', '') : v) : d; }; // Postgres refuses this character
async function round() {
  const c = await sb(), me = account(), { data, error } = await c.auth.getSession(); if (error && navigator.onLine === false) throw new Error('network');
  if (error && /fetch|network|load failed/i.test(error.message)) throw error; if (!me || data?.session?.user?.id !== me.id) throw Object.assign(new Error('sign in again'), { signin: true });
  if (status.state !== 'ok') set('busy'); const device = await local.device(); let failed = null;
  await pull(c, device);
  // files first, then pages, then the notebooks that list them, so another device never sees a page number before the page
  const rank = { assets: 0, pages: 1 }, todo = (await local.outbox()).sort((a, b) => (rank[a.kind] ?? 2) - (rank[b.kind] ?? 2)); status.left = todo.length; hooks?.status();
  const work = async list => { const next = async () => { for (let o; hooks && (o = list.shift());) { try { await push(c, me, device, o); } catch (e) { if (e.signin || !e.code) throw e; failed = e; console.warn('not saved', o.id, e); } status.left--; } }; await Promise.all([next(), next(), next(), next()]); };
  for (const r of [0, 1, 2]) await work(todo.filter(o => (rank[o.kind] ?? 2) === r));
  if (failed) throw failed;
}
async function pull(c, device) {
  for (let at = await local.cursor(); hooks;) {
    const rows = must(await c.from('records').select('id,kind,nb,data,deleted,rev').gt('rev', at).neq('device', device).order('rev').limit(40));
    for (const r of rows) await take(r); if (rows.length) await local.cursor(at = rows.at(-1).rev); if (rows.length < 40) return;
  }
}
async function take(row) { if (!hooks) return; const before = await hooks.before(row); const got = await local.take(row, merge, same); if (got) hooks?.apply(row, before, got.data); }
async function push(c, me, device, o) {
  if (o.kind === 'assets') {
    const b = await local.asset(o.id.slice(6)); if (!b) return local.done(o);
    const { error } = await c.storage.from(BUCKET).upload(`${me.id}/${o.id.slice(6)}`, b, { contentType: b.type || 'application/octet-stream', cacheControl: '31536000' });
    if (error && !/exists|duplicate/i.test(error.message + error.error)) throw Object.assign(new Error(error.message), { code: error.statusCode || error.status }); return local.done(o);
  }
  for (let n = 0; n < 5; n++) {
    const data = await local.read(o); if (!data && !o.rev) return local.done(o); // made and deleted before it was ever sent
    const row = { data: data ? clean(data) : null, deleted: !data, nb: o.nb || null, device }, t = c.from('records');
    const r = o.rev ? await t.update(row).eq('id', o.id).eq('rev', o.rev).select('rev') : await t.insert({ ...row, id: o.id, kind: o.kind }).select('rev');
    if (r.error && r.error.code !== '23505') must(r); if (r.data?.length) return local.done(o, r.data[0].rev, data);
    const cur = must(await c.from('records').select('id,kind,nb,data,deleted,rev').eq('id', o.id)); if (!cur.length) { await local.forget(o.id); o.rev = 0; continue; } // someone else saved it first
    await take(cur[0]); o = await local.entry(o.id); if (!o) return;
  }
  throw Object.assign(new Error('changed too often'), { code: 'busy' });
}
export async function download(id) {
  const me = account(); if (!me) return null; const { data, error } = await (await sb()).storage.from(BUCKET).download(`${me.id}/${id}`); if (error) throw new Error('ยังดาวน์โหลดไฟล์นี้ไม่ได้ ตรวจอินเทอร์เน็ต'); return data;
}
