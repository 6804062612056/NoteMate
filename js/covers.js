// The first page of each notebook as its cover in the library. The pictures are small, made on this device and kept on it, so that the library opens at once.
import { S, ensure, hasAsset, image, loadImage, loadSmall } from './store.js';
import * as K from './ink.js';
import * as Fonts from './fonts.js';
import * as Drive from './drive.js';
import { isPdf, fileOf } from './pdfs.js';
import { isSticker } from './stickers.js';

let db = null, name = '', io = null, busy = false, on = false;
const have = new Map(), queue = [], bad = new Map(); // notebook id -> { key, url, land, r, of }; url is null when the first page is empty; r: width by height of the page called of
const keyOf = n => `${n.updated}|${n.pages[0]}`;
const ask = (mode, f) => new Promise((ok, no) => { if (!db) return ok(); const t = db.transaction('c', mode), r = f(t.objectStore('c')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); });

export async function start(me) {
  name = 'notemate_covers_' + (me || 'local'); on = true;
  db = await new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore('c', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  db.onversionchange = () => db.close();
  for (const c of await ask('readonly', s => s.getAll()) || []) if (!S.notebooks.has(c.id)) drop(c.id); else if (!have.has(c.id)) have.set(c.id, { key: c.key, land: c.land, r: c.r, of: c.of, url: c.buf ? URL.createObjectURL(new Blob([c.buf], { type: 'image/jpeg' })) : null });
}
export const destroy = () => new Promise(ok => { if (!db) return ok(); db.close(); db = null; const r = indexedDB.deleteDatabase(name); r.onsuccess = r.onerror = r.onblocked = ok; });
export function drop(id) { const c = have.get(id); if (c?.url) URL.revokeObjectURL(c.url); have.delete(id); ask('readwrite', s => s.delete(id)).catch(() => {}); }

export const get = id => have.get(id);
const fresh = n => { const c = have.get(n.id); return !!c?.r && (shapes ? c.of === n.pages[0] : c.key === keyOf(n)); };
export const stale = id => { const c = have.get(id); if (c) c.key = c.of = ''; }; // its first page was changed
// Covers are made only for notebooks that are on screen, one at a time. show(id) is told when one is ready.
// shape: only their proportions are needed, for the coloured covers.
let shapes = false;
export function watch(els, show, shape = false) {
  io?.disconnect(); queue.length = 0; shapes = shape; if (!on) return;
  io = new IntersectionObserver(l => { for (const e of l) { const id = e.target.dataset.nb, n = S.notebooks.get(id), at = queue.indexOf(id); if (!e.isIntersecting) { if (at >= 0) queue.splice(at, 1); } else if (n && at < 0 && !fresh(n) && !(Date.now() - bad.get(id) < 60000)) queue.push(id); } next(show); }, { rootMargin: '200px' });
  els.forEach(e => io.observe(e));
}
export function want(ids, show) { for (const id of ids) { const n = S.notebooks.get(id); if (on && n && !fresh(n) && !queue.includes(id) && !(Date.now() - bad.get(id) < 60000)) queue.push(id); } next(show); }
async function next(show) {
  if (busy) return; busy = true;
  for (let id; (id = queue.shift());) { const n = S.notebooks.get(id); if (!n || fresh(n)) continue; try { if (await make(n)) show(id); else bad.set(id, Date.now()); } catch (e) { console.warn('cover', e); bad.set(id, Date.now()); } }
  busy = false;
}
const here = async src => isSticker(src) || Drive.ready() || await hasAsset(src); // a file that cannot be fetched now must not make the app ask for Drive
async function make(n) {
  const key = keyOf(n); await ensure(n.id); const p = S.pages.get(n.pages[0]); if (!p) return false;
  const land = p.w > p.h, r = p.w / p.h; if (shapes) { const c = have.get(n.id); have.set(n.id, { key: '', url: null, ...c, land, r, of: p.id }); return true; }
  const blank = !p.bg && !p.items.length; let blob = null;
  if (!blank) {
    if (p.bg) { if (!await here(isPdf(p.bg) ? fileOf(p.bg) : p.bg)) return false; await (isPdf(p.bg) ? loadSmall(p.bg) : loadImage(p.bg)); }
    for (const i of p.items) if (i.src && await here(i.src)) await loadImage(i.src).catch(() => 0);
    await Fonts.ready(p.items); await document.fonts?.ready; if (p.bg && !image(p.bg, 399)) return false; const cv = K.pageCanvas(p, 399 / p.w); blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', .85)); cv.width = 0; if (!blob) return false;
  }
  if (!S.notebooks.has(n.id)) return false; const was = have.get(n.id); if (was?.url) setTimeout(() => URL.revokeObjectURL(was.url), 5000);
  const now = S.pages.get(p.id) === p ? key : ''; // changed again meanwhile
  have.set(n.id, { key: now, land, r, of: p.id, url: blob && URL.createObjectURL(blob) }); const buf = blob && await blob.arrayBuffer(); await ask('readwrite', s => s.put({ id: n.id, key: now, land, r, of: p.id, buf })).catch(e => console.warn('cover not kept', e)); return true;
}
