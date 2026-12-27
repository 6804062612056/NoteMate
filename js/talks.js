// The AI chats: written on this device as they happen, then sent to the person's Drive, one file for each chat. A chat belongs to the notebook
// it was begun in (nb) and lies in that notebook's folder; one begun in the library has nb '' and lies in the folder "แชต AI".
// A chat is { id, nb, title, made, at, turns }. A turn is one question and its answer: { id, at, me, pics, parts, done }.
// Next to it this device keeps n (counts changes), sent (the n that Drive has), fid and dir (the file and its folder), rev (the version of the file),
// stub (known from Drive, not downloaded yet) and gone (deleted here, Drive not told yet).
import * as Drive from './drive.js';
import { emit, uid } from './store.js';

let db = null, name = '', timer = 0, running = null, again = false, slow = 30000, nest = 35000, looked = 0;
export const state = { code: '' }; // why the last try to reach Drive failed
const dropped = new Set(); // deleted during this visit: an answer that is still being written must not bring it back


export async function start(me) {
  name = 'notemate_talks_' + (me || 'local');
  db = await new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore('t', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  db.onversionchange = () => db.close();
  addEventListener('online', () => soon(2000)); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - looked > 60000) soon(1500); });
}
const ask = (mode, f) => new Promise((ok, no) => { if (!db) return no(new Error('no chat storage')); const t = db.transaction('t', mode), r = f(t.objectStore('t')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); });
const all = () => ask('readonly', s => s.getAll());
// Reads a chat, changes it and writes it in one step, so that two tabs do not overwrite each other. f returns the new one, null to delete it, or undefined to leave it.
const change = (id, f) => { let out; return ask('readwrite', s => { const r = s.get(id); r.onsuccess = () => { out = f(r.result); if (out === null) s.delete(id); else if (out) s.put(out); }; return r; }).then(() => out); };
const waits = t => t.gone || !t.stub && t.n !== t.sent;

// Both copies' turns stay. Of the same turn, the finished or longer one counts.
const longer = (a, b) => b.length - a.length || (b > a ? 1 : 0), fuller = (a, b) => !!a.done !== !!b.done ? (a.done ? a : b) : longer(JSON.stringify(a), JSON.stringify(b)) > 0 ? b : a;
export function join(a = [], b = []) { const m = new Map(a.map(t => [t.id, t])); for (const t of b) m.set(t.id, m.has(t.id) ? fuller(t, m.get(t.id)) : t); return [...m.values()].sort((x, y) => x.at - y.at); }

export const save = t => dropped.has(t.id) ? Promise.resolve() : change(t.id, old => old?.gone ? undefined : { ...old, id: t.id, nb: t.nb || '', title: t.title, made: t.made, at: Date.now(), turns: join(old?.turns, t.turns), n: (old?.n || 0) + 1, stub: false });
export const list = async nb => (await all()).filter(t => !t.gone && (nb === undefined || (t.nb || '') === nb)).sort((a, b) => b.at - a.at).map(t => ({ id: t.id, nb: t.nb || '', title: t.title, at: t.at, waits: waits(t) }));
// Chats whose title or words hold q: id and the words around it. A chat that is still only in Drive is known by its title.
export async function find(q) {
  const low = q.toLowerCase(), out = new Map(); for (const t of await all()) { if (t.gone) continue; let at = ''; for (const x of t.turns || []) { for (const s of [x.me, ...x.parts.filter(p => p.k === 'text').map(p => p.t)]) { const i = s.toLowerCase().indexOf(low); if (i >= 0) { at = (i > 24 ? '…' : '') + s.slice(Math.max(0, i - 24), i + 70).replace(/\s+/g, ' '); break; } } if (at) break; } if (at || t.title.toLowerCase().includes(low)) out.set(t.id, at); } return out;
}
export const waiting = async () => db ? (await all().catch(() => [])).filter(waits).length : 0;
export async function get(id) {
  const t = await ask('readonly', s => s.get(id)); if (!t || t.gone) return null; if (!t.stub) return t;
  const got = check(await Drive.chats.get(t.fid)); return change(id, old => !old || old.gone ? undefined : { ...old, ...got, id, nb: old.nb || got.nb, turns: join(old.turns, got.turns), stub: false, rev: t.rev, n: old.n || 1, sent: old.n || 1 });
}
export async function remove(id) { dropped.add(id); await change(id, t => !t ? undefined : t.fid || t.sent ? { ...t, turns: [], gone: true } : null); soon(500); }
export async function dropBook(nb) { for (const t of await all().catch(() => [])) if (t.nb === nb) await change(t.id, () => null); } // deleted for good in the app; its folder in Drive goes to the trash with the chats in it
export const destroy = () => new Promise(ok => { if (!db) return ok(); db.close(); db = null; clearTimeout(timer); const r = indexedDB.deleteDatabase(name); r.onsuccess = r.onerror = r.onblocked = ok; });

// A file may have been changed by hand, so only what is known is taken from it.
const str = (v, n = 1e6) => typeof v === 'string' ? v.slice(0, n) : '', num = v => Number.isFinite(v) ? v : 0;
function check(j) {
  if (j?.app !== 'notemate-chat' || !Array.isArray(j.turns)) throw new Error('not a chat');
  const part = p => p?.k === 'pic' ? { k: 'pic', title: str(p.title, 80), id: str(p.id, 80), ...(p.set && { set: str(p.set, 40) }), ...(Number.isInteger(p.n) && { n: p.n }), ...(p.credit && { credit: str(p.credit, 200) }) } : p?.k === 'step' ? { k: 'step', n: str(p.n, 60), ok: p.ok === true, ...(p.skip === true && { skip: true }), ...(p.s && { s: str(p.s, 160) }), ...(p.w && { w: str(p.w, 200) }) } : p?.k === 'ask' ? { k: 'ask', id: str(p.id, 80), st: ['applied', 'declined'].includes(p.st) ? p.st : 'wait', ...(p.t && { t: str(p.t, 200) }), calls: (Array.isArray(p.calls) ? p.calls : []).filter(c => Array.isArray(c) && typeof c[0] === 'string' && c[1] && typeof c[1] === 'object').slice(0, 60) } : p?.k === 'open' ? { k: 'open', nb: str(p.nb, 80), page: str(p.page, 80), name: str(p.name, 120) } : ['text', 'note', 'soft'].includes(p?.k) ? { k: p.k, t: str(p.t) } : null;
  return { nb: str(j.nb, 80), title: str(j.title, 80) || 'แชต', made: num(j.made), at: num(j.at), turns: j.turns.filter(t => t && typeof t.id === 'string').map(t => ({ id: t.id, at: num(t.at), me: str(t.me), pics: (Array.isArray(t.pics) ? t.pics : []).filter(s => typeof s === 'string' && s.startsWith('data:image/')), parts: (Array.isArray(t.parts) ? t.parts : []).map(part).filter(Boolean), ...(t.done && { done: true }) })) };
}

// ---------- Drive ----------
export const look = () => { if (db && !document.hidden && !running && !state.code && Drive.ready() && Date.now() - looked > 25000) now(); }; // while the panel is open: what other devices wrote
export function soon(ms = 2000) { clearTimeout(timer); if (db) timer = setTimeout(now, ms); }
export function now() {
  if (!db || !Drive.on()) return Promise.resolve(); clearTimeout(timer); if (running) { again = true; return running; }
  const job = async () => {
    if (!Drive.ready()) { if (await waiting() && Drive.status.state !== 'scope') Drive.trouble('expired'); return; }
    try { await round(); slow = 30000; state.code = ''; } catch (e) { state.code = e.code || 'error'; console.warn('chats', e.code, e.message); if (['expired', 'scope', 'noapi', 'quota'].includes(e.code)) Drive.trouble(e.code); if (e.code !== 'scope') soon(slow); slow = Math.min(slow * 2, 900000); }
  };
  return running = (navigator.locks ? navigator.locks.request('nm-talks', { ifAvailable: true }, l => l ? job() : soon(15000)) : job()).catch(e => console.warn('chats', e)).finally(() => { running = null; emit('talks'); if (again) { again = false; soon(500); } });
}
async function round() {
  looked = Date.now(); const live = new Map(), dead = new Set(), dirs = new Set(), homes = new Map(); let homeless = false;
  for (const f of await Drive.chats.list()) { const p = f.appProperties, id = p.nmChat; if (p.nmKind !== 'chat') { if (!f.trashed) { dirs.add(f.id); if (p.nmBook) homes.set(p.nmBook, f.id); } } else if (f.trashed) dead.add(id); else live.set(id, [...live.get(id) || [], f]); }
  for (const { id } of await all()) {
    const files = live.get(id) || [], f = files[0]; live.delete(id); let t = await ask('readonly', s => s.get(id)); if (!t) continue; // read again, because sending the ones before took time
    if (t.gone) { for (const x of files) await Drive.chats.bin(x.id); await change(id, () => null); continue; }
    if (t.stub) { await change(id, x => !x?.stub ? undefined : f ? stub(id, f) : null); continue; }
    if (f && f.appProperties.nmRev !== t.rev) { // another device wrote in it
      const got = check(await Drive.chats.get(f.id)); t = await change(id, x => { if (!x || x.gone) return undefined; const turns = join(x.turns, got.turns), n = x.n + 1; return { ...x, title: got.title, at: Math.max(x.at, got.at), turns, n, sent: JSON.stringify(turns) === JSON.stringify(got.turns) ? n : 0, fid: f.id, rev: f.appProperties.nmRev }; }); if (!t) continue; emit('talk', id);
    }
    // Deleted in Drive: it is in the trash there, or it is missing from the folder it was put in. Something written here since then is kept and sent again.
    if (!f && t.fid && !waits(t) && (dead.has(id) || dirs.has(t.dir))) { if (await change(id, x => x && !waits(x) ? null : undefined) === null) emit('talk', id); continue; }
    if (f && !waits(t)) continue;
    const rev = uid('r'), out = await Drive.chats.put(f?.id, { id, name: t.title, rev, at: t.at, nb: t.nb, home: homes.get(t.nb) }, JSON.stringify({ app: 'notemate-chat', v: 1, id, nb: t.nb || '', title: t.title, made: t.made, at: t.at, turns: t.turns }));
    if (out) await change(id, x => x && { ...x, ...out, rev, sent: t.n }); else homeless = true;
  }
  for (const [id, [f]] of live) if (!dropped.has(id)) await change(id, x => x ? undefined : stub(id, f));
  if (homeless) soon(nest); nest = homeless ? Math.min(nest * 2, 900000) : 35000; // the notebook's own folder is made first
}
const stub = (id, f) => ({ id, nb: f.appProperties.nmIn || '', title: Drive.chatName(f.name), made: 0, at: +f.appProperties.nmAt || 0, turns: [], stub: true, fid: f.id, dir: f.parents?.[0], rev: f.appProperties.nmRev });
