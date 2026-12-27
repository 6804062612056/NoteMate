// Signing in with Google, and keeping a device's notebooks the same as the account's copy in Supabase.
// The device always writes to its own database first. This file sends the changes, fetches other devices' changes, and merges the two.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import * as Drive from './drive.js';

export const enabled = !window.claude?.use && !!(SUPABASE_URL && SUPABASE_KEY);
export const status = { state: 'off', left: 0, files: 0, old: false }; // files: pictures and PDFs that wait here to go to Drive
// old: the database lacks a table or kind that this version needs. State: off, busy, ok, offline, error, signin
const BUCKET = 'notemate', ME = 'nm_account';
let client = null, local = null, hooks = null, running = null, again = false, timer = 0;

// ---------- account ----------
export function account() { if (!enabled) return null; try { return JSON.parse(localStorage[ME] || 'null'); } catch { return null; } }
async function sb() {
  if (client) return client; const { createClient } = await import('../vendor/supabase.js');
  return client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
}
// An app on the home screen of a phone may show Google's page in a window on top of itself, and stay there after the sign-in. The app below then waits for it:
// it answers when that window asks (so the window knows that it can go), and starts again as soon as the sign-in is done, which nm_signed tells.
// nm_from_app says so as well, for when the app below was started again meanwhile or is asleep: asked for in the app, and come back to a page that is not the app.
const inApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches;
// On Android both windows count as the app, so there the one on top is known by who opened it (seen in Android 12, Chromium 110).
const opened = () => { try { return !!window.opener || sessionStorage.nm_popup === '1'; } catch { return false; } };
let waits = 0; const line = 'BroadcastChannel' in window ? new BroadcastChannel('nm_signin') : null;
if (line) line.onmessage = e => { if (e.data === 'anyone?' && Date.now() - waits < 1200000) line.postMessage('here'); };
const below = async () => opened() || !inApp() && Date.now() - lget('nm_from_app') < 1200000 ? Promise.resolve(true) : !line ? Promise.resolve(false) : new Promise(ok => { const c = new BroadcastChannel('nm_signin'), done = v => { c.close(); ok(v); }; c.onmessage = e => { if (e.data === 'here') done(true); }; c.postMessage('anyone?'); setTimeout(done, 900, false); });
export function onSigned(f) { // f runs when a sign-in was finished in another window. here: it was asked for in this one
  let was = lget('nm_signed'); const look = () => { const v = lget('nm_signed'); if (v === was) return; was = v; f(Date.now() - waits < 1200000); }; setInterval(look, 1500);
  for (const ev of ['storage', 'focus', 'pageshow']) addEventListener(ev, look); document.addEventListener('visibilitychange', look);
}
function leave(ok, said, shut) { // the window on top has done its work
  const el = document.querySelector('#loading'), p = document.createElement('p'), go = document.createElement('button'); p.textContent = ok ? 'ล็อกอินเสร็จแล้ว แตะกากบาทมุมบนซ้ายเพื่อกลับเข้าแอป' : said;
  go.type = 'button'; go.className = 'sec'; go.textContent = 'ใช้ต่อในหน้านี้'; go.onclick = () => { location.href = location.pathname; };
  el.replaceChildren(el.querySelector('h1'), p, go); if (shut) window.close(); return new Promise(() => {});
}
// Coming back from Google the address holds a one-time code. Returns 'new' after a sign-in, or an error text.
export async function finishSignIn() {
  const q = new URLSearchParams(location.search); if (!enabled || !(q.has('code') || q.has('error'))) return null;
  let said = null, kept = null; const onTop = await below(); lset('nm_from_app', ''); const forDrive = lget('nm_drive_ask'), was = account(); lset('nm_drive_ask', '');
  if (q.has('error')) said = forDrive ? 'ยังไม่ได้เชื่อม Google Drive ลองอีกครั้ง' : q.get('error') === 'access_denied' ? 'ยกเลิกการล็อกอินแล้ว' : 'ล็อกอินไม่สำเร็จ ลองอีกครั้ง';
  else try {
    const { data, error } = await (await sb()).auth.getSession(), u = data?.session?.user; if (error || !u) throw error || new Error('no session');
    localStorage[ME] = JSON.stringify({ id: u.id, email: u.email || '' }); said = 'new';
    if (forDrive && data.session.provider_token) { Drive.grant(u.id, data.session.provider_token); kept = keepPass(u.id, data.session.provider_refresh_token); if (was?.id === u.id) said = 'เชื่อม Google Drive แล้ว'; }
  } catch (e) { console.error('sign-in', e); said = 'ล็อกอินไม่สำเร็จ ลองอีกครั้ง'; }
  history.replaceState(null, '', location.pathname); const ok = said === 'new' || said === 'เชื่อม Google Drive แล้ว';
  if (ok) lset('nm_signed', String(Date.now()));
  if (onTop && kept) await Promise.race([kept, new Promise(r => setTimeout(r, 5000))]); // the window may be closed right after this
  return onTop ? leave(ok, said, ok || q.get('error') === 'access_denied') : said;
}
// Google's lasting permission goes to supabase/functions/drive-pass, which trades it for a new pass every hour. Without that function the person links Drive again by hand.
async function askPass(id, body = {}) {
  const { data } = await (await sb()).auth.getSession(), s = data?.session; if (s?.user?.id !== id) throw new Error('not signed in');
  const r = await fetch(SUPABASE_URL + '/functions/v1/drive-pass', { method: 'POST', headers: { Authorization: 'Bearer ' + s.access_token, apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('drive-pass ' + r.status); return r.json();
}
async function keepPass(id, save) { if (save) for (const ms of [0, 5000, 30000]) { await new Promise(ok => setTimeout(ok, ms)); try { await askPass(id, { save }); return; } catch (e) { console.warn('drive permission not kept', e.message); } } }
if (enabled) Drive.renewWith(askPass);
// On Android a page of Google's opens in a Chrome window on top of the app, and only a window that the app opened itself may close itself again.
const ownWindow = () => { try { return /Android/i.test(navigator.userAgent) && inApp() ? window.open('about:blank', '_blank') : null; } catch { return null; } };
export async function signIn(drive, saved) { // always asks for the person's Drive too. drive: the same account again, for a new pass. saved: what must be finished before this page may go
  const me = account(); lset('nm_drive_ask', '1'); waits = Date.now(); lset('nm_from_app', inApp() ? String(waits) : ''); const w = ownWindow(); try { if (w) w.sessionStorage.nm_popup = '1'; } catch { /* opener tells */ } // before anything that takes time: a window may only open right after a tap
  let r; try { await saved; r = await (await sb()).auth.signInWithOAuth({ provider: 'google', options: { skipBrowserRedirect: !!w, redirectTo: location.origin + location.pathname, scopes: Drive.SCOPE, queryParams: { access_type: 'offline', ...(drive && me ? { prompt: 'consent', login_hint: me.email, include_granted_scopes: 'true' } : { prompt: 'select_account consent' }) } } }); } catch (error) { r = { error }; }
  const { data, error } = r; if (error) w?.close(); else if (w && !w.closed) w.location.replace(data.url); if (error) throw new Error('เปิดหน้าล็อกอินไม่สำเร็จ ลองอีกครั้ง');
}
export async function signOut(forget, wipe) {
  if (lget('nm_keys_todo') === 'off') { await now(); if (lget('nm_keys_todo') === 'off') throw new Error('ยังลบคีย์ออกจากบัญชีไม่สำเร็จ ต่ออินเทอร์เน็ตแล้วลองออกอีกครั้ง'); }
  clearTimeout(timer); hooks = null; await running?.catch(() => {});
  try { await (await sb()).auth.signOut({ scope: 'local' }); } catch (e) { console.warn('sign-out', e); }
  Drive.renewWith(null); Drive.dropPass(); if (forget && account()) Drive.forget(account().id);
  if (forget) forgetKeys(here()); else forgetKeys(list('nm_keys_got')); // keys kept in the account do not stay behind for the next person
  delete localStorage[ME]; if (forget) { await wipe?.(); await local?.destroy(); } location.href = location.pathname;
}

// ---------- API keys in the account (off until the person switches it on) ----------
// nm_keys: 'on' while the account keeps keys. nm_keys_todo: names changed here and not sent yet, or 'off'. nm_keys_got: names that came from or went to the account.
const lget = k => { try { return localStorage[k] || ''; } catch { return ''; } }, lset = (k, v) => { try { if (v) localStorage[k] = v; else delete localStorage[k]; } catch { /* storage is blocked */ } };
const list = k => { try { const l = JSON.parse(lget(k) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } }, isKey = k => /^cn_key(_[a-z]+)?$/.test(k), here = () => Object.keys(localStorage).filter(isKey);
let keysAt = 0;
export const keysKept = () => !!account() && lget('nm_keys') === 'on';
export function keepKeys(yes) { lset('nm_keys', yes ? 'on' : ''); lset('nm_keys_todo', yes ? JSON.stringify(here()) : 'off'); return now(); }
export function keyChanged(name) { if (!keysKept()) return; lset('nm_keys_todo', JSON.stringify([...new Set([...list('nm_keys_todo'), name])])); soon(); }
const forgetKeys = l => { l.filter(isKey).forEach(k => lset(k, '')); ['nm_keys', 'nm_keys_todo', 'nm_keys_got'].forEach(k => lset(k, '')); };
async function syncKeys(c, me) {
  const todo = lget('nm_keys_todo'); if (!todo && Date.now() - keysAt < 60000) return; const t = () => c.from('ai_keys');
  if (todo === 'off') { must(await t().delete().eq('user_id', me.id)); if (lget('nm_keys_todo') === 'off') lset('nm_keys_todo', ''); lset('nm_keys_got', ''); keysAt = Date.now(); return; }
  const row = must(await t().select('keys').eq('user_id', me.id))[0], names = list('nm_keys_todo');
  if (todo) {
    const keys = { ...row?.keys }; for (const k of names) if (lget(k)) keys[k] = lget(k); else delete keys[k];
    must(row ? await t().update({ keys }).eq('user_id', me.id) : await t().insert({ keys })); if (lget('nm_keys_todo') !== todo) return soon(); // changed again meanwhile
    lset('nm_keys_todo', ''); lset('nm_keys', 'on'); fromAccount(keys);
  } else if (row) { lset('nm_keys', 'on'); fromAccount(row.keys); } else { lset('nm_keys', ''); lset('nm_keys_got', ''); } // switched off on another device; the key typed here stays here
  keysAt = Date.now();
}
function fromAccount(keys) {
  const got = Object.keys(keys).filter(k => isKey(k) && typeof keys[k] === 'string'), gone = list('nm_keys_got').filter(k => !got.includes(k)); let moved = false;
  for (const k of got) if (lget(k) !== keys[k]) { lset(k, keys[k]); moved = true; } for (const k of gone) if (lget(k)) { lset(k, ''); moved = true; }
  lset('nm_keys_got', JSON.stringify(got)); if (moved) hooks?.keys();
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
  local = db; hooks = h; Drive.use(account().id); set('busy');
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
  await pull(c, device); await local.seed(); let old = false; const dated = e => { if (!['23514', '42P01', 'PGRST205'].includes(e.code)) throw e; old = true; };
  await syncKeys(c, me).catch(dated);
  // pages first, then the notebooks that list them, so another device never sees a page number before the page
  const rank = { pages: 1 }, todo = (await local.outbox()).filter(o => o.kind !== 'assets').sort((a, b) => (rank[a.kind] ?? 2) - (rank[b.kind] ?? 2)); status.left = todo.length; hooks?.status();
  const work = async list => { const next = async () => { for (let o; hooks && (o = list.shift());) { try { await push(c, me, device, o); } catch (e) { if (e.signin || !e.code) throw e; if (o.kind === 'settings' && e.code === '23514') { old = true; continue; } failed = e; console.warn('not saved', o.id, e); } status.left--; } }; await Promise.all([next(), next(), next(), next()]); };
  sendFiles(); for (const r of [1, 2]) await work(todo.filter(o => (rank[o.kind] ?? 2) === r));
  status.old = old; if (failed) throw failed;
}
async function pull(c, device) {
  for (let at = await local.cursor(); hooks;) {
    const rows = must(await c.from('records').select('id,kind,nb,data,deleted,rev').gt('rev', at).neq('device', device).order('rev').limit(40));
    for (const r of rows) await take(r); if (rows.length) await local.cursor(at = rows.at(-1).rev); if (rows.length < 40) return;
  }
}
async function take(row) { if (!hooks) return; const before = await hooks.before(row); const got = await local.take(row, merge, same); if (got) hooks?.apply(row, before, got.data); }
// Pictures and PDFs go only to the person's Drive, never to Supabase, whose free space everybody shares. Without a pass from Google they
// wait here. This runs beside the syncing of pages, because a large PDF takes minutes and the writing must not wait for it.
let sending = null, rest = 0, slow = 20000;
export const retryFiles = () => { rest = 0; slow = 20000; return sendFiles(); };
function sendFiles() {
  if (sending || !hooks) return sending; const job = async () => {
    const todo = (await local.outbox()).filter(o => o.kind === 'assets'); count(todo.length); if (!todo.length || Date.now() < rest) return;
    if (!Drive.ready()) return Drive.status.state === 'scope' || Drive.trouble('expired');
    for (const o of todo) {
      if (!hooks) return; const id = o.id.slice(6), b = await local.asset(id);
      try { if (b) await Drive.putAsset(id, b); } catch (e) { console.warn('drive file', id, e.code, e.message); Drive.trouble(e.code); rest = Date.now() + slow; slow = Math.min(slow * 2, 900000); return; }
      await local.done(o); slow = 20000; count(status.files - 1);
    }
  };
  return sending = (navigator.locks ? navigator.locks.request('nm-files', { ifAvailable: true }, l => l && job()) : job()).catch(e => console.warn('files', e)).finally(() => { sending = null; });
}
const count = n => { if (status.files !== n) { status.files = n; hooks?.status(); } };
async function push(c, me, device, o) {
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
  const me = account(); if (!me) return null; const { data, error } = await (await sb()).storage.from(BUCKET).download(`${me.id}/${id}`); if (!error) return data;
  if (navigator.onLine === false || /fetch|network|load failed/i.test(error.message || '')) throw new Error('ยังดาวน์โหลดไฟล์นี้ไม่ได้ ตรวจอินเทอร์เน็ต');
  const b = await (Drive.ready() ? Drive.getAsset(id) : Promise.reject({ code: 'expired' })).catch(e => { if (e.code !== 'expired') throw e; Drive.trouble('expired'); hooks?.inDrive(); throw new Error('ไฟล์นี้อยู่ใน Google Drive กดเชื่อม Drive ใหม่เพื่อเปิด'); }); if (b) return b; throw new Error('ไฟล์นี้ยังไม่อยู่ใน Google Drive เครื่องที่เพิ่มไฟล์อาจยังส่งไม่เสร็จ');
}
