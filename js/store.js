// State, undo history and storage. Every record is immutable: edits replace the object.
import * as Sync from './sync.js';
import * as Drive from './drive.js';
import { isPdf, drawPdf, dropped, phone, SIZES, pace } from './pdfs.js';
import * as Stickers from './stickers.js';
import * as Keep from './keep.js';
export const uid = p => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const S = { folders: new Map(), notebooks: new Map(), pages: new Map(), recs: new Map(), decks: new Map(), elems: new Map(), settings: { finger: 'auto', bar: 'top', theme: 'auto', scroll: 'vertical', ai_side: 'right', ai_width: 350, motion: 'on', covers: 'page', sort: 'updated', home: null, summary_look: 'notes', summary_length: 'normal', summary_stickers: 'on', summary_web: 'on', summary_rules: '' } };
export const app = { view: 'library', nb: null, page: 0, tabs: [], filter: { kind: 'all' } };

const subs = {};
export const on = (ev, f) => ((subs[ev] ||= []).push(f), f);
export const emit = (ev, d) => (subs[ev] || []).forEach(f => f(d));

// ---------- history ----------
const past = [], future = [];
let open = null;
export function tx(label, fn, group) {
  if (open) return fn();
  open = { label, group, ch: new Map() };
  try { return fn(); } finally {
    const e = open; open = null;
    const top = past.at(-1); if (e.ch.size && group?.startsWith('text:') && top?.group === group) { for (const [k, c] of e.ch) { const t = top.ch.get(k); if (t) t.after = c.after; else top.ch.set(k, c); } future.length = 0; emit('history'); } // one text box is one step to undo, however often it was saved
    else if (e.ch.size) { past.push(e); if (past.length > 300) keepLast(); future.length = 0; emit('history'); }
  }
}
export const author = { ai: false }; // while the AI writes on a page: new things there are marked by: 'ai', so that they can be told from the person's own
export function put(kind, id, obj) {
  const before = S[kind].get(id) || null, k = kind + ':' + id;
  if (author.ai && obj && kind === 'pages') { const had = new Set(before?.items.map(i => i.id)); obj = { ...obj, items: obj.items.map(i => i.by || had.has(i.id) ? i : { ...i, by: 'ai' }) }; }
  if (open) { const c = open.ch.get(k); if (c) c.after = obj; else open.ch.set(k, { kind, id, before, after: obj }); }
  apply(kind, id, obj);
}
function apply(kind, id, obj) {
  const old = S[kind].get(id);
  if (obj) S[kind].set(id, obj); else S[kind].delete(id);
  dirty.set(kind + ':' + id, { kind, id, obj, nb: (obj || old)?.nb });
  schedule(); emit('change', { kind, id });
}
function step(from, to, side) {
  if (!from.length) return null;
  const g = from.at(-1).group; let e;
  do {
    e = from.pop(); to.push(e);
    const list = [...e.ch.values()]; if (side === 'before') list.reverse();
    for (const c of list) apply(c.kind, c.id, c[side]);
  } while (g && from.at(-1)?.group === g);
  emit('history'); return e.label;
}
// The last 300 steps are kept. An order of the AI is one step however many changes it took, and is kept or dropped whole.
function keepLast() { let n = past.reduce((n, e, i) => n + !(i && e.group && e.group === past[i - 1].group), 0); while (n-- > 300) { const g = past[0].group; do past.shift(); while (g && past[0]?.group === g); } }
export const undo = () => step(past, future, 'before');
export const redo = () => step(future, past, 'after');
// What was done in one order to the AI (a group) can be taken back later too, when the person has gone on working since. Their own work stays.
const changesOf = group => { const m = new Map(); for (const e of past) if (e.group === group) for (const [k, c] of e.ch) { const t = m.get(k); if (t) t.after = c.after; else m.set(k, { ...c }); } return m; };
export const canUndoGroup = group => !!group && past.some(e => e.group === group) && !past.some(e => e.reverts === group);
export const lastGroup = (start, but) => past.findLast(e => e.group?.startsWith(start) && e.group !== but && canUndoGroup(e.group))?.group || null;
export const recent = n => past.slice(-n).map(e => e.label);
export function madeIn(group) { const l = new Set(); if (group) { const all = [...changesOf(group).values()], had = new Set(all.flatMap(c => c.kind === 'pages' && c.before ? c.before.items.map(i => i.id) : [])); for (const c of all) { if (!c.before) l.add(c.id); if (c.kind === 'pages' && c.after) for (const i of c.after.items) if (!had.has(i.id)) l.add(i.id); } } return l; } // ids of what came into being in that order
export function undoGroup(group) {
  if (!canUndoGroup(group)) return null; const first = past.findIndex(e => e.group === group), label = past[first].label; if (past.slice(first).every(e => e.group === group)) { undo(); return { label, kept: 0 }; }
  const l = [...changesOf(group).values()], now = c => S[c.kind].get(c.id) || null, plain = n => ({ ...n, updated: 0 }), kept = new Set(), to = new Map();
  for (const c of l) if (c.kind === 'pages' && !c.before && now(c) && now(c) !== c.after) kept.add(c.id); // a page of the AI on which the person has written since
  const books = new Set(l.filter(c => c.kind === 'notebooks' && !c.before && now(c) && (!Sync.same(plain(now(c)), plain(c.after)) || now(c).pages.some(i => kept.has(i)))).map(c => c.id)); // a notebook of the AI that the person has used since stays whole
  for (const c of l) {
    const cur = now(c), same = cur === c.after; if (books.has(c.id) || kept.has(c.id) || c.kind === 'pages' && books.has((c.after || cur)?.nb)) continue; if (!cur && c.after) continue; // deleted since
    let v = same || !c.before ? c.before : Sync.merge(c.after, cur, c.before);
    if (c.kind === 'notebooks' && v && cur) { const add = cur.pages.filter(i => kept.has(i) && !v.pages.includes(i)); if (add.length) v = { ...v, pages: [...v.pages, ...add] }; if (!v.pages.length) { kept.add(c.id); continue; } }
    if (cur || v) to.set(c.kind + ':' + c.id, { ...c, v });
  }
  for (const id of kept) if (S.notebooks.has(id)) for (const i of S.notebooks.get(id).pages) to.delete('pages:' + i);
  tx('เลิกทำ: ' + label.replace(/^AI: /, ''), () => { for (const c of to.values()) put(c.kind, c.id, c.v); if (open) open.reverts = group; }); return { label, kept: kept.size };
}
export const canUndo = () => past.length > 0;
export const canRedo = () => future.length > 0;

// ---------- stroke packing ----------
// Tenths of a unit. Strokes with ink: 2 keep hundredths, written as decimals, which every version can read.
const pack = (p, fine) => { const m = fine ? 100 : 10, d = m / 10; let a = 0, b = 0, out = []; for (let i = 0; i < p.length; i += 3) { const x = Math.round(p[i] * m), y = Math.round(p[i + 1] * m); out.push((x - a) / d, (y - b) / d, Math.round(p[i + 2] * 100)); a = x; b = y; } return out.join(' '); };
const unpack = s => { const n = s.split(' ').map(Number); let a = 0, b = 0; for (let i = 0; i < n.length; i += 3) { a += n[i]; b += n[i + 1]; n[i] = Math.round(a * 10) / 100; n[i + 1] = Math.round(b * 10) / 100; n[i + 2] /= 100; } return n; };
export const packPage = p => JSON.stringify({ ...p, items: p.items.map(i => i.t === 'stroke' ? { ...i, p: pack(i.p, i.ink === 2) } : i) });
const unpackObj = p => ({ ...p, items: p.items.map(i => typeof i.p === 'string' ? { ...i, p: unpack(i.p) } : i) });
export const unpackPage = s => unpackObj(JSON.parse(s));

// ---------- saving ----------
const dirty = new Map();
let timer = 0, busy = false, wait = 700, backend = null;
export const saving = { state: 'saved', where: '' };
const mark = s => { if (saving.state !== s) { saving.state = s; emit('saving', s); } };
function schedule(ms = wait) { mark(saving.state === 'error' ? 'error' : 'dirty'); clearTimeout(timer); timer = setTimeout(flush, ms); }
export async function flush() {
  if (busy || !backend) return;
  busy = true;
  try {
    while (dirty.size) {
      const [k, d] = dirty.entries().next().value;
      dirty.delete(k);
      try { await backend.write(d); } catch (e) { if (!dirty.has(k)) dirty.set(k, d); throw e; }
    }
    wait = 700; mark('saved');
  } catch (e) {
    console.error('save failed', e); mark('error');
    wait = Math.min(wait * 2, 30000); clearTimeout(timer); timer = setTimeout(flush, wait);
  } finally { busy = false; }
}
export const pending = () => dirty.size > 0 || busy;
export function saveSettings(patch) {
  emit('setting', { before: S.settings, patch }); // js/guard.js remembers how it was
  S.settings = { ...S.settings, ...patch };
  dirty.set('settings', { kind: 'settings', id: 'settings', obj: S.settings }); schedule(); emit('settings');
}

// The page each notebook was left at (js/places.js). It lies in the settings, so it follows the account, but it is no change that anybody made: nothing is told of it and nothing is drawn again.
const setPlaces = o => { S.settings = { ...S.settings, places: o }; const d = dirty.get('settings'); dirty.set('settings', { kind: 'settings', id: 'settings', obj: S.settings, ...((!d || d.only) && { only: 'places' }) }); schedule(); };
export const places = {
  all: () => Object.entries(S.settings.places || {}),
  put: (nb, o) => setPlaces(Object.fromEntries([...Object.entries(S.settings.places || {}).filter(([k]) => k !== nb), [nb, o]].sort((a, b) => b[1].at - a[1].at).slice(0, 200))),
  del: nb => { if (S.settings.places?.[nb]) { const { [nb]: _, ...rest } = S.settings.places; setPlaces(rest); } },
};

// ---------- backend: IndexedDB (this device) ----------
// With an account, every write also leaves a note in the outbox: what the account's copy was before the change (base) and its number (rev).
const shared = ({ ai_width, ...s }) => s; // the panel's width depends on the screen, so it stays with the device
const LOCAL = 'claudenote', dbOf = a => a ? 'notemate_' + a.id : LOCAL;
async function idbBackend(me = null) {
  const db = await new Promise((ok, no) => {
    const r = indexedDB.open(dbOf(me), 2);
    r.onupgradeneeded = () => { const d = r.result, make = n => d.objectStoreNames.contains(n) || d.createObjectStore(n); if (!d.objectStoreNames.contains('pages')) d.createObjectStore('pages').createIndex('nb', 'nb'); ['meta', 'assets', 'outbox', 'sync'].forEach(make); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  db.onversionchange = () => db.close();
  const q = (st, mode, f) => new Promise((ok, no) => { const t = db.transaction(st, mode), r = f(t.objectStore(st)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); });
  const many = (sts, f) => new Promise((ok, no) => { const t = db.transaction(sts, 'readwrite'), get = (s, k) => new Promise((y, n) => { const r = t.objectStore(s).get(k); r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); }); let out; t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error || new Error('not saved')); f((s, k, v) => v === null ? t.objectStore(s).delete(k) : t.objectStore(s).put(v, k), get).then(v => { out = v; }, e => { try { t.abort(); } catch { /* already over */ } no(e); }); });
  const at = kind => kind === 'pages' ? 'pages' : 'meta', plain = (kind, r) => !r ? null : kind === 'pages' ? JSON.parse(r.data) : kind === 'settings' ? shared(r.obj) : r.obj; // plain: the form that is sent to the account
  const row = (kind, nb, d, was) => !d ? null : kind === 'settings' ? { kind, obj: { ...was, ...d } } : kind === 'pages' ? { nb: d.nb || nb, data: JSON.stringify(d) } : { kind, obj: d };
  const value = d => d.obj ? d.kind === 'pages' ? { nb: d.obj.nb, data: packPage(d.obj) } : { kind: d.kind, obj: d.obj } : null;
  navigator.storage?.persist?.().catch(() => {});
  const self = {
    where: me ? 'ในเครื่องนี้และบัญชี ' + me.email : 'ในเครื่องนี้',
    meta: () => q('meta', 'readonly', s => s.getAll()),
    pages: async nb => (await q('pages', 'readonly', s => s.index('nb').getAll(nb))).map(r => unpackPage(r.data)),
    write: async d => {
      if (d.only) { const r = await q('meta', 'readonly', s => s.get(d.id)); if (r) d = { ...d, obj: { ...r.obj, [d.only]: d.obj[d.only] } }; } // just this part, so that another tab's settings stay
      if (!me) return q(at(d.kind), 'readwrite', s => d.obj ? s.put(value(d), d.id) : s.delete(d.id));
      await many([at(d.kind), 'outbox', 'sync'], async (set, get) => {
        const o = await get('outbox', d.id), rev = o ? 0 : await get('sync', d.id) || 0, had = o || !(rev || d.kind === 'settings') ? null : plain(d.kind, await get(at(d.kind), d.id)), old = rev ? had : null;
        if (d.kind === 'settings' && !o && Sync.same(had, shared(d.obj))) return set(at(d.kind), d.id, value(d)); // only this device's own part changed
        set('outbox', d.id, o ? { ...o, n: o.n + 1 } : { id: d.id, kind: d.kind, nb: d.nb || null, base: old, rev, n: 1 }); set(at(d.kind), d.id, value(d));
      }); Sync.soon();
    },
    putAsset: async (b, id = uid('as')) => { const buf = await b.arrayBuffer(); await many(['assets', 'outbox'], async set => { set('assets', id, { type: b.type, buf, ...(b.name && { name: b.name }) }); if (me) set('outbox', 'asset:' + id, { id: 'asset:' + id, kind: 'assets', n: 1 }); }); Sync.soon(); return id; },
    resend: ids => me && many(['assets', 'outbox'], async (set, get) => { for (const id of ids) if (!await get('outbox', 'asset:' + id) && await get('assets', id)) set('outbox', 'asset:' + id, { id: 'asset:' + id, kind: 'assets', n: 1 }); }),
    getAsset: async id => { const b = await self.asset(id); if (b || !me) return b; const got = await Sync.download(id), buf = await got.arrayBuffer(); await q('assets', 'readwrite', s => s.put({ type: got.type, buf, ...(got.name && { name: got.name }) }, id)); return got; },
    has: id => q('assets', 'readonly', s => s.count(id)),
    keepAsset: async (id, b) => { const buf = await b.arrayBuffer(); await q('assets', 'readwrite', s => s.put({ type: b.type, buf }, id)); }, // a file that came from Drive, so it need not go there
    // what js/sync.js needs
    asset: async id => { const r = await q('assets', 'readonly', s => s.get(id)); return r && (r.name ? new File([r.buf], r.name, { type: r.type }) : new Blob([r.buf], { type: r.type })); },
    outbox: () => q('outbox', 'readonly', s => s.getAll()), count: () => q('outbox', 'readonly', s => s.count()), entry: id => q('outbox', 'readonly', s => s.get(id)),
    read: async o => plain(o.kind, await q(at(o.kind), 'readonly', s => s.get(o.id))),
    device: async () => { const d = await q('sync', 'readonly', s => s.get('~device')); if (d) return d; const n = uid('dv'); await q('sync', 'readwrite', s => s.put(n, '~device')); return n; },
    cursor: async v => v === undefined ? await q('sync', 'readonly', s => s.get('~cursor')) || 0 : q('sync', 'readwrite', s => s.put(v, '~cursor')),
    forget: id => many(['outbox', 'sync'], async (set, get) => { const o = await get('outbox', id); if (o) set('outbox', id, { ...o, rev: 0, base: null }); set('sync', id, null); }),
    // the first device to sign in gives the account its settings
    seed: () => many(['meta', 'outbox', 'sync'], async (set, get) => { if (!await get('sync', 'settings') && !await get('outbox', 'settings') && await get('meta', 'settings')) set('outbox', 'settings', { id: 'settings', kind: 'settings', nb: null, base: null, rev: 0, n: 1 }); }),
    // sent: drop the note, unless the thing was changed again meanwhile
    done: (o, rev, sent) => many(['outbox', 'sync'], async (set, get) => { const x = await get('outbox', o.id); if (rev) set('sync', o.id, rev); if (x) set('outbox', o.id, x.n === o.n ? null : { ...x, base: sent, rev }); }),
    // a newer copy from the account: merge it with what waits here
    take: (r, merge, same) => many([at(r.kind), 'outbox', 'sync'], async (set, get) => {
      if ((await get('sync', r.id) || 0) >= r.rev) return null; const theirs = r.deleted ? null : r.data, mine = await get(at(r.kind), r.id), fresh = r.kind === 'settings' && !await get('sync', r.id), o = fresh ? null : await get('outbox', r.id), data = o ? merge(o.base, plain(r.kind, mine), theirs) : theirs;
      if (fresh) set('outbox', r.id, null); if (o) set('outbox', r.id, same(data, theirs) ? null : { ...o, base: theirs, rev: r.rev, n: o.n + 1 }); set('sync', r.id, r.rev); set(at(r.kind), r.id, row(r.kind, r.nb, data, mine?.obj)); return { data };
    }),
    destroy: () => new Promise(ok => { db.close(); const r = indexedDB.deleteDatabase(dbOf(me)); r.onsuccess = r.onerror = r.onblocked = ok; }),
    raw: { keys: s => q(s, 'readonly', x => x.getAllKeys()), get: (s, k) => q(s, 'readonly', x => x.get(k)), clear: async () => { for (const s of ['meta', 'pages', 'assets']) await q(s, 'readwrite', x => x.clear()); }, close: () => db.close() },
  };
  return self;
}
async function oldSettings() { try { const b = await idbBackend(), r = (await b.meta()).find(r => r.kind === 'settings'); b.raw.close(); if (r) { S.settings = { ...S.settings, ...r.obj }; await backend.write({ kind: 'settings', id: 'settings', obj: S.settings }); } } catch (e) { console.warn('old settings', e); } }
// Notebooks written on this device before signing in.
export async function localBooks() { if (!Sync.account()) return 0; const b = await idbBackend(); try { return (await b.meta()).filter(r => r.kind === 'notebooks').length; } finally { b.raw.close(); } }
export async function moveLocal() { // copy everything into the account's database, and only then empty the old one
  const from = await idbBackend();
  for (const k of await from.raw.keys('assets')) await backend.putAsset(await from.asset(k), k);
  for (const k of await from.raw.keys('pages')) { const obj = unpackPage((await from.raw.get('pages', k)).data); await backend.write({ kind: 'pages', id: k, obj, nb: obj.nb }); }
  for (const r of await from.meta()) if (r.kind !== 'settings') await backend.write({ kind: r.kind, id: r.obj.id, obj: r.obj, nb: r.obj.nb });
  await from.raw.clear(); from.raw.close(); location.reload();
}
// A change that came from another device. `before` is what this page held when the change was being stored.
const hooks = {
  before: async r => { await flush(); return r.kind === 'settings' ? S.settings : S[r.kind].get(r.id); }, status: () => emit('saving', saving.state), keys: () => emit('keys'), inDrive: () => emit('indrive'),
  apply({ kind, id, nb }, before, data) {
    if (kind === 'settings') { if (!data) return; const late = S.settings !== before; S.settings = { ...S.settings, ...(late ? Sync.merge(shared(before), shared(S.settings), data) : data) }; if (late) saveSettings({}); else emit('settings'); return; }
    if (kind === 'pages' && !loaded.has(nb)) return; const cur = S[kind].get(id), k = kind + ':' + id, open = kind === 'pages' ? d => d && unpackObj(d) : d => d, shut = kind === 'pages' ? p => p ? JSON.parse(packPage(p)) : null : d => d ?? null;
    const late = cur !== before, obj = open(late ? Sync.merge(shut(before), shut(cur), data) : data); // late: edited here in the last moments
    if (obj) S[kind].set(id, obj); else S[kind].delete(id); if (late) { dirty.set(k, { kind, id, obj, nb: (obj || cur)?.nb }); schedule(); }
    if ([...past, ...future].some(e => e.ch.has(k))) { past.length = future.length = 0; emit('history'); } // undoing here would throw away the other device's work
    emit('change', { kind, id });
  },
};

// ---------- backend: the artifact's private database (follows the account across devices) ----------
async function cloudBackend() {
  const c = window.claude; if (!c?.use) return null;
  const late = new Promise(r => setTimeout(r, 12000, null));
  const get = n => Promise.race([c.use(n).catch(() => null), late]);
  const [db, user, assets] = await Promise.all([get('db'), get('user'), get('assets')]);
  const me = db && user && await user.id(); if (!me) return null;
  const root = 'data/users/' + me, meta = db.collection(root + '/lib/meta'), col = nb => db.collection(root + '/nb/' + nb);
  const CH = 70000, rev = new Map(), sizes = new Map();
  const all = async q => { const r = await q.limit(1000).get(); if (r.empty && r.metadata.fromCache) throw new Error('ยังติดต่อที่เก็บข้อมูลไม่ได้'); return r.docs; };
  return {
    where: 'ในบัญชี Claude ของคุณ',
    meta: async () => (await all(meta)).map(d => JSON.parse(d.data().j)),
    pages: async nb => {
      const docs = new Map((await all(col(nb))).map(d => [d.id, d.data()])), out = [];
      for (const [id, d] of docs) {
        if (id.includes('~')) continue;
        let s = d.j, ok = true;
        for (let i = 1; i < d.n; i++) { const part = docs.get(`${id}~${d.r % 2}~${i}`); if (part?.r !== d.r) ok = false; else s += part.j; }
        rev.set(id, d.r); sizes.set(id, d.n);
        if (ok) out.push(unpackPage(s)); else console.error('page parts missing', id);
      }
      return out;
    },
    write: async d => {
      if (d.kind !== 'pages') return d.obj ? meta.doc(d.id).set({ j: JSON.stringify({ kind: d.kind, obj: d.obj }) }) : meta.doc(d.id).delete();
      const c = col(d.nb);
      if (!d.obj) { await c.doc(d.id).delete(); for (let i = 1; i < (sizes.get(d.id) || 1); i++) for (const k of [0, 1]) await c.doc(`${d.id}~${k}~${i}`).delete(); return; }
      // long pages are split; the head is written last, so a cut-off save keeps the older copy
      const s = packPage(d.obj), n = Math.ceil(s.length / CH) || 1, r = (rev.get(d.id) || 0) + 1;
      for (let i = 1; i < n; i++) await c.doc(`${d.id}~${r % 2}~${i}`).set({ r, j: s.slice(i * CH, (i + 1) * CH) });
      await c.doc(d.id).set({ r, n, j: s.slice(0, CH) }); rev.set(d.id, r); sizes.set(d.id, Math.max(n, sizes.get(d.id) || 1));
    },
    putAsset: async b => { if (!assets) throw new Error('บัญชีนี้อัปโหลดรูปไม่ได้'); return (await assets.upload(b)).id; },
    getAsset: async id => { const r = await fetch('/_blob/' + id); if (!r.ok) throw new Error('asset ' + r.status); return r.blob(); },
    url: id => '/_blob/' + id,
  };
}

const memBackend = () => { const a = new Map(); return { where: '', temp: true, meta: async () => [], pages: async () => [], write: async () => {}, putAsset: async b => { const id = uid('as'); a.set(id, b); return id; }, getAsset: async id => a.get(id) }; };

const loaded = new Map();
export async function boot() {
  const came = await Sync.finishSignIn(), me = Sync.account();
  backend = (window.claude?.use && await cloudBackend()) || await idbBackend(me).catch(e => (console.error(e), memBackend()));
  saving.where = backend.where; saving.temp = !!backend.temp;
  const rows = await backend.meta(); readMeta(rows);
  if (me && !rows.some(r => r.kind === 'settings')) await oldSettings(); // signed in just now: keep looking the way it did
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => document.hidden ? flush() : refresh());
  if (me && !saving.temp) Sync.begin(backend, hooks);
  return came;
}
function readMeta(rows) {
  for (const k of ['folders', 'notebooks', 'recs', 'decks', 'elems']) S[k].clear();
  for (const r of rows) if (r.kind === 'settings') S.settings = { ...S.settings, ...r.obj }; else S[r.kind]?.set(r.obj.id, r.obj);
}
// coming back to the app: pick up what another device saved
async function refresh() {
  if (!backend?.url || pending()) return;
  try {
    const rows = await backend.meta(), pages = app.nb ? await backend.pages(app.nb) : null;
    if (pending()) return;
    readMeta(rows);
    for (const k of loaded.keys()) if (k !== app.nb) loaded.delete(k);
    pages?.forEach(p => S.pages.set(p.id, p));
    past.length = future.length = 0; emit('history'); emit('change', { kind: 'all' });
  } catch (e) { console.warn('refresh', e); }
}
export function ensure(nb) {
  if (!loaded.has(nb)) loaded.set(nb, backend.pages(nb).then(ps => ps.forEach(p => S.pages.has(p.id) || S.pages.set(p.id, p)), e => { loaded.delete(nb); throw e; }));
  return loaded.get(nb);
}
export const markLoaded = nb => loaded.set(nb, Promise.resolve());
export const putAsset = b => backend.putAsset(b);
export const resend = async ids => { await backend.resend?.(ids); }; // files that are here but not in Drive go there again
export const getAsset = id => backend.getAsset(id);
export const hasAsset = async id => backend.has ? !!await backend.has(id) : true; // is the file on this device
// The account's file store takes data files but no audio type, so a recording is kept there as JSON.
export const asData = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });
export const fromData = s => { const k = s.indexOf(','), a = atob(s.slice(k + 1)), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i); return new Blob([u], { type: s.slice(5, k).replace(/;base64$/, '') }); };
export const putAudio = async b => backend.url ? backend.putAsset(new Blob([JSON.stringify({ audio: await asData(b) })], { type: 'application/json' })) : backend.putAsset(b);
export const getAudio = async id => { const b = await backend.getAsset(id); return backend.url ? fromData(JSON.parse(await b.text()).audio) : b; };

// ---------- images ----------
const imgs = new Map(), bad = new Map(); // bad: when something could not be opened, so that scrolling does not ask for it again and again
export function image(id, px = 1e4) { // px: how wide it is about to be drawn
  if (Stickers.isSticker(id)) return Stickers.canvas(id);
  if (isPdf(id)) return pdfPage(id, px);
  const e = imgs.get(id); if (e) return e.ok ? e.img : null; if (Date.now() - bad.get(id) < 15000) return null;
  loadImage(id).then(() => emit('image', id), err => { bad.set(id, Date.now()); console.error('image', id, err); }); return null;
}
// Drawn PDF pages take up to 16 MB each, so only the ones used last are kept. Each is drawn as wide as it is needed: s, m or l (pdfs.js).
const shown = new Map(), MANY = phone ? { s: 24, m: 4, l: 2 } : { s: 60, m: 12, l: 8 }, ORDER = ['s', 'm', 'l'], key = (id, z) => z + id;
const lost = e => !!e.cv?.getContext('2d')?.isContextLost?.(); // the browser took its memory back
function pdfPage(id, px) {
  const z = ORDER.find(z => px <= SIZES[z]) || 'l', at = ORDER.indexOf(z);
  for (const k of ORDER.slice(at)) { const e = shown.get(key(id, k)); if (!e?.cv) continue; if (lost(e)) { shown.delete(key(id, k)); continue; } e.used = performance.now(); return e.cv; }
  if (!shown.get(key(id, z)) && !(Date.now() - bad.get(id) < 15000)) loadPdf(id, z).then(() => emit('image', id), err => { if (err === dropped) return; bad.set(id, Date.now()); console.error('pdf', id, err); emit('image', id); setTimeout(() => emit('image', id), 16000); });
  for (const k of ORDER.slice(0, at).reverse()) { const e = shown.get(key(id, k)); if (e?.cv && !lost(e)) { e.used = performance.now(); return e.cv; } } return z !== 's' ? softPage(id) : null; // a softer one until the sharp one is ready
}
// The file behind a page. A large one that is only in Drive is read piece by piece, so that the page in view need not wait for all of it, and is kept once all of it is here.
const LARGE = 3e6;
async function pdfFile(id) {
  if (backend.has && !await backend.has(id) && Drive.ready()) try { const p = await Drive.parts(id); if (p?.size > LARGE) return { ...p, whole: b => backend.keepAsset(id, b), again: () => getAsset(id) }; } catch (e) { console.warn('pdf in parts', e.message); }
  return getAsset(id);
}
// A page that was seen on this device before is shown from its picture until the real one is drawn.
const softs = new Map(); // page -> { cv }
function softPage(ref) {
  const was = softs.get(ref); if (was) return was.cv; const e = { cv: null }; softs.set(ref, e); if (softs.size > 4) softs.delete(softs.keys().next().value);
  Keep.pic(ref).then(b => b && createImageBitmap(b)).then(im => { if (!im || softs.get(ref) !== e) return; e.cv = im; emit('image', ref); }).catch(() => {}); return null;
}
const pictured = new Set();
function keepPic(ref, cv) { // half a second later, when nothing else is being drawn
  if (pictured.has(ref)) return; pictured.add(ref);
  setTimeout(function later() { if (pace.busy()) return setTimeout(later, 500); if (!cv.width || lost({ cv })) return pictured.delete(ref); const k = Math.min(1, 1000 / cv.width), s = document.createElement('canvas'); s.width = Math.round(cv.width * k); s.height = Math.round(cv.height * k); s.getContext('2d').drawImage(cv, 0, 0, s.width, s.height); s.toBlob(b => { s.width = 0; if (b) Keep.putPic(ref, b); }, 'image/jpeg', .8); }, 500);
}
function loadPdf(id, size, must) {
  const k = key(id, size), was = shown.get(k); if (was && (was.cv || was.must || !must)) { was.used = performance.now(); return was.p; }
  try { localStorage.cn_pdf = 1; } catch { /* no storage */ } const e = { size, must, used: performance.now(), cv: null }; shown.set(k, e);
  e.p = drawPdf(id, size, pdfFile, must).catch(err => { if (!err?.memory) throw err; freeImages(); emit('memory'); return drawPdf(id, size, pdfFile, must); }).then(cv => { e.cv = cv; e.used = performance.now(); bad.delete(id); softs.delete(id); if (size !== 's') keepPic(id, cv); trim(size, MANY[size] * 2); setTimeout(trim, phone ? 600 : 2000, size, MANY[size], 400); return cv; });
  e.p.catch(() => { if (shown.get(k) === e) shown.delete(k); }); return e.p;
}
function trim(size, most, idle = 0) { // what the last painting used stays, even when that is many pages
  const l = [...shown].filter(([, e]) => e.cv && e.size === size).sort((a, b) => a[1].used - b[1].used), newest = l.at(-1)?.[1].used;
  for (const [k, e] of l.slice(0, Math.max(0, l.length - most))) if (newest - e.used > idle) { shown.delete(k); e.cv.width = 0; }
}
export function freeImages() { trim('l', 1); trim('m', 2); trim('s', 8); } // when memory is short
export const failed = id => Date.now() - bad.get(id) < 15000;
export const loadSmall = id => loadPdf(id, 's', true); // a PDF page, 400 pixels wide
export function loadImage(id) {
  if (Stickers.isSticker(id)) return document.fonts.load(`700 24px ${Stickers.FONT}`, 'กa').then(() => Stickers.canvas(id), () => Stickers.canvas(id));
  if (isPdf(id)) return loadPdf(id, 'l', true);
  let e = imgs.get(id); if (e) return e.p;
  e = { ok: false, img: new Image() }; imgs.set(id, e);
  const show = src => new Promise((ok, no) => { e.img.onload = ok; e.img.onerror = () => no(new Error('โหลดรูปไม่ได้')); e.img.src = src; });
  e.p = (async () => {
    try { await show(URL.createObjectURL(await getAsset(id))); }
    catch (x) { if (!backend.url) throw x; e.img = new Image(); e.img.crossOrigin = 'anonymous'; await show(backend.url(id)); }
    e.ok = true; return e.img;
  })();
  e.p.catch(() => imgs.delete(id));
  return e.p;
}
