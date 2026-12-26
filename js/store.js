// State, undo history and storage. Every record is immutable: edits replace the object.
export const uid = p => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const S = { folders: new Map(), notebooks: new Map(), pages: new Map(), recs: new Map(), decks: new Map(), elems: new Map(), settings: { finger: 'auto', bar: 'top', theme: 'auto', scroll: 'vertical', ai_side: 'right', ai_width: 350, scribble: 'off' } };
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
    if (e.ch.size) { past.push(e); if (past.length > 300) past.shift(); future.length = 0; emit('history'); }
  }
}
export function put(kind, id, obj) {
  const before = S[kind].get(id) || null, k = kind + ':' + id;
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
export const undo = () => step(past, future, 'before');
export const redo = () => step(future, past, 'after');
export const canUndo = () => past.length > 0;
export const canRedo = () => future.length > 0;

// ---------- stroke packing ----------
const pack = p => { let a = 0, b = 0, out = []; for (let i = 0; i < p.length; i += 3) { const x = Math.round(p[i] * 10), y = Math.round(p[i + 1] * 10); out.push(x - a, y - b, Math.round(p[i + 2] * 100)); a = x; b = y; } return out.join(' '); };
const unpack = s => { const n = s.split(' ').map(Number); let a = 0, b = 0; for (let i = 0; i < n.length; i += 3) { a += n[i]; b += n[i + 1]; n[i] = a / 10; n[i + 1] = b / 10; n[i + 2] /= 100; } return n; };
export const packPage = p => JSON.stringify({ ...p, items: p.items.map(i => i.t === 'stroke' ? { ...i, p: pack(i.p) } : i) });
export const unpackPage = s => { const p = JSON.parse(s); p.items = p.items.map(i => typeof i.p === 'string' ? { ...i, p: unpack(i.p) } : i); return p; };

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
  S.settings = { ...S.settings, ...patch };
  dirty.set('settings', { kind: 'settings', id: 'settings', obj: S.settings }); schedule(); emit('settings');
}

// ---------- backend: IndexedDB (this device) ----------
async function idbBackend() {
  const db = await new Promise((ok, no) => {
    const r = indexedDB.open('claudenote', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('meta'); r.result.createObjectStore('pages').createIndex('nb', 'nb'); r.result.createObjectStore('assets'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  const q = (st, mode, f) => new Promise((ok, no) => { const t = db.transaction(st, mode), r = f(t.objectStore(st)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); });
  navigator.storage?.persist?.().catch(() => {});
  return {
    where: 'ในเครื่องนี้',
    meta: () => q('meta', 'readonly', s => s.getAll()),
    pages: async nb => (await q('pages', 'readonly', s => s.index('nb').getAll(nb))).map(r => unpackPage(r.data)),
    write: d => d.kind === 'pages'
      ? q('pages', 'readwrite', s => d.obj ? s.put({ nb: d.obj.nb, data: packPage(d.obj) }, d.id) : s.delete(d.id))
      : q('meta', 'readwrite', s => d.obj ? s.put({ kind: d.kind, obj: d.obj }, d.id) : s.delete(d.id)),
    putAsset: async b => { const id = uid('as'); const buf = await b.arrayBuffer(); await q('assets', 'readwrite', s => s.put({ type: b.type, buf }, id)); return id; },
    getAsset: async id => { const r = await q('assets', 'readonly', s => s.get(id)); return r && new Blob([r.buf], { type: r.type }); },
  };
}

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
  backend = (window.claude?.use && await cloudBackend()) || await idbBackend().catch(e => (console.error(e), memBackend()));
  saving.where = backend.where; saving.temp = !!backend.temp;
  readMeta(await backend.meta());
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => document.hidden ? flush() : refresh());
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
export const getAsset = id => backend.getAsset(id);
// The account's file store takes data files but no audio type, so a recording is kept there as JSON.
export const asData = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });
export const fromData = s => { const k = s.indexOf(','), a = atob(s.slice(k + 1)), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i); return new Blob([u], { type: s.slice(5, k).replace(/;base64$/, '') }); };
export const putAudio = async b => backend.url ? backend.putAsset(new Blob([JSON.stringify({ audio: await asData(b) })], { type: 'application/json' })) : backend.putAsset(b);
export const getAudio = async id => { const b = await backend.getAsset(id); return backend.url ? fromData(JSON.parse(await b.text()).audio) : b; };

// ---------- images ----------
const imgs = new Map();
export function image(id) {
  const e = imgs.get(id); if (e) return e.ok ? e.img : null;
  loadImage(id).then(() => emit('image', id), err => console.error('image', id, err)); return null;
}
export function loadImage(id) {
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
